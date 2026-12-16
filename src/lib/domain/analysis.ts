import type { ParsedGPX } from './gpx';
import { planTrip, type Pause, type TripPlan } from './trip';
import {
	buildRouteConditions,
	type RouteCondition,
	type SunTimes,
	type WeatherData
} from './weather';

export interface TripAnalysisInput {
	gpx: ParsedGPX;
	startTime: Date;
	pauses: Pause[];
	averageSpeedKmh: number;
	weather: WeatherData[];
	sun: SunTimes;
}

export interface DaylightSummary {
	startsBeforeSunrise: boolean;
	arrivesAfterSunset: boolean;
	/** Minutes of the ride that happen between sunrise and sunset. */
	daylightMinutes: number;
}

export interface WeatherSummary {
	hourlyEntries: number;
	minTemperature: number | null;
	maxTemperature: number | null;
	maxWind: number | null;
	totalPrecipitation: number;
	worstWeatherCode: number;
	firstRain: Date | null;
}

export interface TripAnalysis {
	plan: TripPlan;
	conditions: RouteCondition[];
	/** Forecast entries between departure and arrival. */
	windowWeather: WeatherData[];
	daylight: DaylightSummary;
	weather: WeatherSummary;
}

const MINUTE = 60_000;

export function analyzeTrip(input: TripAnalysisInput): TripAnalysis {
	const { gpx, startTime, pauses, averageSpeedKmh, weather, sun } = input;

	const plan = planTrip(
		gpx.totalDistanceKm,
		startTime,
		pauses,
		averageSpeedKmh,
		gpx.points[gpx.points.length - 1]
	);

	const conditions = buildRouteConditions({
		points: gpx.points,
		cumulativeKm: gpx.cumulativeKm,
		startTime,
		pauses,
		weather,
		averageSpeedKmh
	});

	const windowWeather = weather.filter((w) => w.time >= startTime && w.time <= plan.arrival);

	const daylightStart = Math.max(startTime.getTime(), sun.sunrise.getTime());
	const daylightEnd = Math.min(plan.arrival.getTime(), sun.sunset.getTime());

	return {
		plan,
		conditions,
		windowWeather,
		daylight: {
			startsBeforeSunrise: startTime < sun.sunrise,
			arrivesAfterSunset: plan.arrival > sun.sunset,
			daylightMinutes: Math.max(0, (daylightEnd - daylightStart) / MINUTE)
		},
		weather: summarizeWeather(windowWeather)
	};
}

export function summarizeWeather(entries: WeatherData[]): WeatherSummary {
	if (entries.length === 0) {
		return {
			hourlyEntries: 0,
			minTemperature: null,
			maxTemperature: null,
			maxWind: null,
			totalPrecipitation: 0,
			worstWeatherCode: 0,
			firstRain: null
		};
	}

	let minTemperature = Infinity;
	let maxTemperature = -Infinity;
	let maxWind = 0;
	let totalPrecipitation = 0;
	let worstWeatherCode = 0;
	let firstRain: Date | null = null;

	for (const entry of entries) {
		if (entry.temperature < minTemperature) minTemperature = entry.temperature;
		if (entry.temperature > maxTemperature) maxTemperature = entry.temperature;
		if (entry.windSpeed > maxWind) maxWind = entry.windSpeed;
		totalPrecipitation += entry.precipitation;
		if (entry.weatherCode > worstWeatherCode) worstWeatherCode = entry.weatherCode;
		if (entry.precipitation > 0 && firstRain === null) firstRain = entry.time;
	}

	return {
		hourlyEntries: entries.length,
		minTemperature,
		maxTemperature,
		maxWind,
		totalPrecipitation,
		worstWeatherCode,
		firstRain
	};
}

export interface DepartureOption {
	departure: Date;
	arrival: Date;
	avgTemperature: number | null;
	maxPrecipitation: number;
	maxWindSpeed: number;
	arrivesAfterSunset: boolean;
	/** Lower is better. */
	score: number;
	recommended: boolean;
}

export interface CompareDeparturesInput extends Omit<TripAnalysisInput, 'startTime'> {
	/** First departure to compare (usually the current start time). */
	from: Date;
	stepMinutes?: number;
	count?: number;
}

/**
 * Scores the same ride at several departure times using the already fetched
 * hourly forecast, so no extra network requests are needed.
 */
export function compareDepartures({
	gpx,
	pauses,
	averageSpeedKmh,
	weather,
	sun,
	from,
	stepMinutes = 30,
	count = 8
}: CompareDeparturesInput): DepartureOption[] {
	const endPoint = gpx.points[gpx.points.length - 1];
	const options: DepartureOption[] = [];

	for (let i = 0; i < count; i++) {
		const departure = new Date(from.getTime() + i * stepMinutes * MINUTE);
		const plan = planTrip(gpx.totalDistanceKm, departure, pauses, averageSpeedKmh, endPoint);
		const entries = weather.filter((w) => w.time >= departure && w.time <= plan.arrival);
		if (entries.length === 0) continue;

		let temperatureSum = 0;
		let maxPrecipitation = 0;
		let maxWindSpeed = 0;
		for (const entry of entries) {
			temperatureSum += entry.temperature;
			if (entry.precipitation > maxPrecipitation) maxPrecipitation = entry.precipitation;
			if (entry.windSpeed > maxWindSpeed) maxWindSpeed = entry.windSpeed;
		}

		const avgTemperature = temperatureSum / entries.length;
		const arrivesAfterSunset = plan.arrival > sun.sunset;

		const score =
			maxPrecipitation * 8 +
			maxWindSpeed * 0.25 +
			Math.abs(avgTemperature - 18) * 0.6 +
			(arrivesAfterSunset ? 10 : 0);

		options.push({
			departure,
			arrival: plan.arrival,
			avgTemperature,
			maxPrecipitation,
			maxWindSpeed,
			arrivesAfterSunset,
			score,
			recommended: false
		});
	}

	const best = options.reduce<DepartureOption | null>(
		(current, option) => (current === null || option.score < current.score ? option : current),
		null
	);
	if (best) best.recommended = true;

	return options;
}
