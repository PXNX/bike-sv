import { bearing, pointAtDistance, type LatLon } from './geo';
import { estimateArrivalTime, type Pause } from './trip';

export interface WeatherData {
	time: Date;
	temperature: number;
	windSpeed: number;
	/** Direction the wind comes from, in degrees clockwise from north. */
	windDirection: number;
	precipitation: number;
	weatherCode: number;
}

export interface SunTimes {
	sunrise: Date;
	sunset: Date;
}

export interface RouteWeather {
	weather: WeatherData[];
	sun: SunTimes;
}

export interface WindComponent {
	/** Positive is a headwind, negative a tailwind. */
	headwind: number;
	crosswind: number;
	label: 'headwind' | 'tailwind' | 'crosswind';
}

const DEG_TO_RAD = Math.PI / 180;

// --- Third-party API (only called from the server proxy) -------------------

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
// A hung upstream must not hang the proxy request forever.
const FETCH_TIMEOUT_MS = 15_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** UTC calendar date `days` away from `date`, in Open-Meteo's `YYYY-MM-DD`. */
function dayString(date: Date, days = 0): string {
	return new Date(date.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * With `timezone=auto` Open-Meteo returns wall-clock times without an offset
 * (`2026-07-01T14:00`) and the offset of those times in `utc_offset_seconds`.
 * Reading the string as UTC and subtracting the offset gives the absolute
 * instant, independent of the timezone the server runs in.
 */
function parseOpenMeteoTime(localTime: string, utcOffsetSeconds: number): Date {
	return new Date(Date.parse(`${localTime}Z`) - utcOffsetSeconds * 1000);
}

export async function fetchWeatherFromOpenMeteo(
	lat: number,
	lon: number,
	startTime: Date,
	endTime: Date,
	fetchFn: typeof fetch = fetch
): Promise<WeatherData[]> {
	// Dates are local to the location, which we only learn from the response,
	// so request a buffer day on each side and filter by instant afterwards.
	const start = dayString(startTime, -1);
	const end = dayString(endTime, 1);

	const url =
		`${OPEN_METEO_URL}?` +
		`latitude=${lat}&longitude=${lon}&` +
		`hourly=temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code&` +
		`start_date=${start}&end_date=${end}&timezone=auto`;

	const response = await fetchFn(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
	if (!response.ok) throw new Error(`Open-Meteo weather request failed (${response.status})`);
	const data = await response.json();
	const utcOffsetSeconds: number = data.utc_offset_seconds ?? 0;

	const weather: WeatherData[] = [];
	const startMs = startTime.getTime();
	const endMs = endTime.getTime();
	for (let i = 0; i < data.hourly.time.length; i++) {
		const time = parseOpenMeteoTime(data.hourly.time[i], utcOffsetSeconds);
		const timeMs = time.getTime();
		// An hourly entry covers [time, time + 1h): keep the hour a ride starts in.
		if (timeMs <= endMs && timeMs + HOUR_MS > startMs) {
			weather.push({
				time,
				temperature: data.hourly.temperature_2m[i],
				windSpeed: data.hourly.wind_speed_10m[i],
				windDirection: data.hourly.wind_direction_10m[i],
				precipitation: data.hourly.precipitation[i],
				weatherCode: data.hourly.weather_code[i]
			});
		}
	}

	return weather;
}

export async function fetchSunTimesFromOpenMeteo(
	lat: number,
	lon: number,
	date: Date,
	fetchFn: typeof fetch = fetch
): Promise<SunTimes> {
	const start = dayString(date, -1);
	const end = dayString(date, 1);

	const url =
		`${OPEN_METEO_URL}?` +
		`latitude=${lat}&longitude=${lon}&` +
		`daily=sunrise,sunset&` +
		`start_date=${start}&end_date=${end}&timezone=auto`;

	const response = await fetchFn(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
	if (!response.ok) throw new Error(`Open-Meteo sun times request failed (${response.status})`);
	const data = await response.json();
	const utcOffsetSeconds: number = data.utc_offset_seconds ?? 0;

	// Pick the local day of `date`: the requested window is padded with UTC
	// days, which around local midnight would otherwise select the wrong day.
	const localDate = new Date(date.getTime() + utcOffsetSeconds * 1000).toISOString().slice(0, 10);
	const days: string[] = data.daily.time ?? [];
	const index = Math.max(days.indexOf(localDate), 0);

	return {
		sunrise: parseOpenMeteoTime(data.daily.sunrise[index], utcOffsetSeconds),
		sunset: parseOpenMeteoTime(data.daily.sunset[index], utcOffsetSeconds)
	};
}

// --- Client helper (goes through the cached server proxy) ------------------

export async function fetchRouteWeather(
	lat: number,
	lon: number,
	startTime: Date,
	endTime: Date,
	fetchFn: typeof fetch = fetch
): Promise<RouteWeather> {
	const params = new URLSearchParams({
		lat: String(lat),
		lon: String(lon),
		start: startTime.toISOString(),
		end: endTime.toISOString()
	});

	const response = await fetchFn(`/api/weather?${params}`, {
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
	});
	if (!response.ok) throw new Error(`Weather request failed (${response.status})`);

	const data = await response.json();
	return {
		weather: data.weather.map((entry: WeatherData & { time: string }) => ({
			...entry,
			time: new Date(entry.time)
		})),
		sun: {
			sunrise: new Date(data.sun.sunrise),
			sunset: new Date(data.sun.sunset)
		}
	};
}

// --- Derived data ----------------------------------------------------------

export type WindDirectionLabel = 'headwind' | 'tailwind' | 'crosswind' | 'mixed';

/** Classifies wind components relative to their own speed. */
export function windDirectionLabel(headwind: number, crosswind: number): WindDirectionLabel {
	const magnitude = Math.hypot(headwind, crosswind);
	if (magnitude === 0) return 'mixed';
	if (Math.abs(headwind) >= magnitude * 0.34) return headwind > 0 ? 'headwind' : 'tailwind';
	if (Math.abs(crosswind) >= magnitude * 0.34) return 'crosswind';
	return 'mixed';
}

export function windComponent(
	windSpeedKmh: number,
	windFromDeg: number,
	headingDeg: number
): WindComponent {
	const delta = (windFromDeg - headingDeg) * DEG_TO_RAD;
	const headwind = windSpeedKmh * Math.cos(delta);
	const crosswind = Math.abs(windSpeedKmh * Math.sin(delta));

	const direction = windDirectionLabel(headwind, crosswind);
	const label: WindComponent['label'] =
		direction === 'headwind' || direction === 'tailwind' ? direction : 'crosswind';

	return { headwind, crosswind, label };
}

export interface WindSummary {
	/** Mean headwind component in km/h; positive is a headwind. */
	netHeadwindKmh: number;
	/** Mean crosswind component in km/h. */
	averageCrosswindKmh: number;
	/** Mean wind speed along the route in km/h. */
	meanSpeedKmh: number;
	label: WindDirectionLabel | 'calm';
	/** Route samples that carried wind data. */
	sampled: number;
}

/** The wind a rider meets along the whole route, averaged over the samples. */
export function summarizeWind(conditions: RouteCondition[]): WindSummary {
	let headwindSum = 0;
	let crosswindSum = 0;
	let speedSum = 0;
	let sampled = 0;

	for (const condition of conditions) {
		if (!condition.wind) continue;
		headwindSum += condition.wind.headwind;
		crosswindSum += Math.abs(condition.wind.crosswind);
		speedSum += Math.hypot(condition.wind.headwind, condition.wind.crosswind);
		sampled += 1;
	}

	if (sampled === 0) {
		return {
			netHeadwindKmh: 0,
			averageCrosswindKmh: 0,
			meanSpeedKmh: 0,
			label: 'calm',
			sampled: 0
		};
	}

	const netHeadwindKmh = headwindSum / sampled;
	const averageCrosswindKmh = crosswindSum / sampled;
	const meanSpeedKmh = speedSum / sampled;
	// Cancelling headwind and tailwind leaves a real wind, not calm.
	const label: WindSummary['label'] =
		meanSpeedKmh < 2 ? 'calm' : windDirectionLabel(netHeadwindKmh, averageCrosswindKmh);

	return { netHeadwindKmh, averageCrosswindKmh, meanSpeedKmh, label, sampled };
}

export interface RouteCondition {
	distanceKm: number;
	point: LatLon;
	arrival: Date;
	heading: number;
	weather?: WeatherData;
	wind?: WindComponent;
}

export interface BuildRouteConditionsOptions {
	points: LatLon[];
	cumulativeKm: number[];
	startTime: Date;
	pauses: Pause[];
	weather: WeatherData[];
	averageSpeedKmh?: number;
	sampleCount?: number;
	/** Speed multiplier at a distance, e.g. from the route gradient. */
	speedFactorAt?: (distanceKm: number) => number;
}

/**
 * Sample the route at evenly spaced points and attach the ETA, the riding
 * heading and the matching hourly weather forecast to each sample.
 */
export function buildRouteConditions({
	points,
	cumulativeKm,
	startTime,
	pauses,
	weather,
	averageSpeedKmh = 20,
	sampleCount = 6,
	speedFactorAt
}: BuildRouteConditionsOptions): RouteCondition[] {
	const totalDistanceKm = cumulativeKm.length > 0 ? cumulativeKm[cumulativeKm.length - 1] : 0;
	if (totalDistanceKm === 0 || sampleCount < 1) return [];

	const conditions: RouteCondition[] = [];

	for (let i = 0; i < sampleCount; i++) {
		const distanceKm = (totalDistanceKm * i) / (sampleCount - 1 || 1);
		const point = pointAtDistance(points, cumulativeKm, distanceKm);
		if (!point) continue;

		const ahead = pointAtDistance(
			points,
			cumulativeKm,
			Math.min(distanceKm + 0.25, totalDistanceKm)
		);
		const behind = pointAtDistance(points, cumulativeKm, Math.max(distanceKm - 0.25, 0));
		const heading = ahead && behind ? bearing(behind, ahead) : 0;
		const arrival = estimateArrivalTime(startTime, distanceKm, pauses, averageSpeedKmh, {
			speedFactorAt
		});
		const weatherAtArrival = closestWeather(weather, arrival);

		conditions.push({
			distanceKm,
			point,
			arrival,
			heading,
			weather: weatherAtArrival,
			wind: weatherAtArrival
				? windComponent(weatherAtArrival.windSpeed, weatherAtArrival.windDirection, heading)
				: undefined
		});
	}

	return conditions;
}

/** True when the hourly forecast is ascending by time, which is the normal case. */
function isAscendingByTime(weather: WeatherData[]): boolean {
	for (let i = 1; i < weather.length; i++) {
		if (weather[i].time.getTime() < weather[i - 1].time.getTime()) return false;
	}
	return true;
}

// Forecast arrays are immutable data, so the sortedness check can be cached
// per array: the first call pays for the scan, every later one is O(log n).
const ascendingByTime = new WeakMap<WeatherData[], boolean>();

function isAscending(weather: WeatherData[]): boolean {
	let ascending = ascendingByTime.get(weather);
	if (ascending === undefined) {
		ascending = isAscendingByTime(weather);
		ascendingByTime.set(weather, ascending);
	}
	return ascending;
}

/** First index whose time is >= `timeMs`, for a forecast ascending by time. */
function lowerBound(weather: WeatherData[], timeMs: number): number {
	let lo = 0;
	let hi = weather.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (weather[mid].time.getTime() < timeMs) lo = mid + 1;
		else hi = mid;
	}
	return lo;
}

/** First index whose time is > `timeMs`, for a forecast ascending by time. */
function upperBound(weather: WeatherData[], timeMs: number): number {
	let lo = 0;
	let hi = weather.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (weather[mid].time.getTime() <= timeMs) lo = mid + 1;
		else hi = mid;
	}
	return lo;
}

/**
 * Forecast entries whose hour overlaps `[start, end]`: an hourly entry at
 * `time` covers `[time, time + 1h)`, so a ride starting at 10:15 still sees
 * the 10:00 forecast. Binary search over the ascending forecast; unsorted
 * input falls back to a filter.
 */
export function weatherWindow(weather: WeatherData[], start: Date, end: Date): WeatherData[] {
	const startMs = start.getTime();
	const endMs = end.getTime();
	if (startMs > endMs) return [];
	const overlaps = (entry: WeatherData) => {
		const time = entry.time.getTime();
		return time <= endMs && time + HOUR_MS > startMs;
	};
	if (!isAscending(weather)) return weather.filter(overlaps);
	return weather.slice(upperBound(weather, startMs - HOUR_MS), upperBound(weather, endMs));
}

/** Hourly weather entry closest to `time`, or undefined without data. */
export function closestWeather(weather: WeatherData[], time: Date): WeatherData | undefined {
	if (weather.length === 0) return undefined;
	const target = time.getTime();

	// The forecast is normally ascending by time, so binary search finds the
	// entries just before and after the target. Unsorted input keeps the scan.
	if (!isAscending(weather)) {
		let closest = weather[0];
		let closestDelta = Math.abs(closest.time.getTime() - target);
		for (let i = 1; i < weather.length; i++) {
			const delta = Math.abs(weather[i].time.getTime() - target);
			if (delta < closestDelta) {
				closest = weather[i];
				closestDelta = delta;
			}
		}
		return closest;
	}

	const index = lowerBound(weather, target);

	let bestIndex: number;
	if (index === 0) {
		bestIndex = 0;
	} else if (index === weather.length) {
		bestIndex = weather.length - 1;
	} else {
		// On a tie the earlier entry wins, matching the linear scan.
		const beforeDelta = target - weather[index - 1].time.getTime();
		const afterDelta = weather[index].time.getTime() - target;
		bestIndex = beforeDelta <= afterDelta ? index - 1 : index;
	}

	// Duplicate timestamps: the linear scan would return the first of them.
	const bestTime = weather[bestIndex].time.getTime();
	while (bestIndex > 0 && weather[bestIndex - 1].time.getTime() === bestTime) bestIndex--;

	return weather[bestIndex];
}

// WMO weather codes as returned by Open-Meteo.
const WEATHER_DESCRIPTIONS: Record<number, string> = {
	0: 'Clear sky',
	1: 'Mainly clear',
	2: 'Partly cloudy',
	3: 'Overcast',
	45: 'Foggy',
	48: 'Foggy',
	51: 'Light drizzle',
	53: 'Drizzle',
	55: 'Heavy drizzle',
	56: 'Light freezing drizzle',
	57: 'Heavy freezing drizzle',
	61: 'Light rain',
	63: 'Rain',
	65: 'Heavy rain',
	66: 'Light freezing rain',
	67: 'Heavy freezing rain',
	71: 'Light snow',
	73: 'Snow',
	75: 'Heavy snow',
	77: 'Snow grains',
	80: 'Light rain showers',
	81: 'Rain showers',
	82: 'Violent rain showers',
	85: 'Light snow showers',
	86: 'Heavy snow showers',
	95: 'Thunderstorm',
	96: 'Thunderstorm with hail',
	99: 'Thunderstorm with heavy hail'
};

export function getWeatherDescription(code: number): string {
	return WEATHER_DESCRIPTIONS[code] ?? 'Unknown';
}
