/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
	buildRouteConditions,
	closestWeather,
	fetchSunTimesFromOpenMeteo,
	fetchWeatherFromOpenMeteo,
	getWeatherDescription,
	summarizeWind,
	weatherWindow,
	windComponent,
	type RouteCondition,
	type WeatherData
} from './weather';

/** A fetch stand-in that returns `payload` and records the requested URL. */
function mockFetch(payload: unknown): { fetchFn: typeof fetch; requestedUrl: () => string } {
	let requested = '';
	const fetchFn = (async (input: string | URL | Request) => {
		requested = String(input);
		return { ok: true, json: async () => payload };
	}) as unknown as typeof fetch;
	return { fetchFn, requestedUrl: () => requested };
}

const entry = (hour: number, overrides: Partial<WeatherData> = {}): WeatherData => ({
	time: new Date(`2026-06-01T${String(hour).padStart(2, '0')}:00:00`),
	temperature: 18,
	windSpeed: 20,
	windDirection: 0,
	precipitation: 0,
	weatherCode: 0,
	...overrides
});

describe('windComponent', () => {
	test('wind from ahead is a headwind', () => {
		const wind = windComponent(20, 90, 90);
		expect(wind.headwind).toBeCloseTo(20, 5);
		expect(wind.label).toBe('headwind');
	});

	test('wind from behind is a tailwind', () => {
		const wind = windComponent(20, 270, 90);
		expect(wind.headwind).toBeCloseTo(-20, 5);
		expect(wind.label).toBe('tailwind');
	});

	test('side wind is mostly crosswind', () => {
		const wind = windComponent(20, 0, 90);
		expect(wind.headwind).toBeCloseTo(0, 5);
		expect(wind.crosswind).toBeCloseTo(20, 5);
		expect(wind.label).toBe('crosswind');
	});
});

describe('getWeatherDescription', () => {
	// Every WMO code Open-Meteo can return, per its weather_code documentation.
	const documented: Record<number, string> = {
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

	for (const [code, description] of Object.entries(documented)) {
		test(`describes code ${code}`, () => {
			expect(getWeatherDescription(Number(code))).toBe(description);
		});
	}

	test("returns 'Unknown' for an unmapped code", () => {
		expect(getWeatherDescription(42)).toBe('Unknown');
	});
});

describe('closestWeather', () => {
	test('picks the hourly entry nearest in time', () => {
		const weather = [entry(8), entry(9), entry(10)];
		expect(closestWeather(weather, new Date('2026-06-01T09:20:00'))?.time.getHours()).toBe(9);
		expect(closestWeather(weather, new Date('2026-06-01T09:50:00'))?.time.getHours()).toBe(10);
		expect(closestWeather([], new Date())).toBeUndefined();
	});

	test('clamps to the ends of the forecast', () => {
		const weather = [entry(8), entry(9), entry(10)];
		expect(closestWeather(weather, new Date('2026-06-01T05:00:00'))?.time.getHours()).toBe(8);
		expect(closestWeather(weather, new Date('2026-06-01T23:00:00'))?.time.getHours()).toBe(10);
	});

	test('prefers the earlier entry on a tie', () => {
		const weather = [entry(8), entry(9), entry(10)];
		expect(closestWeather(weather, new Date('2026-06-01T09:30:00'))?.time.getHours()).toBe(9);
	});

	test('prefers the first of duplicate timestamps', () => {
		const first = entry(9, { temperature: 1 });
		const second = entry(9, { temperature: 2 });
		expect(closestWeather([first, second], new Date('2026-06-01T09:30:00'))).toBe(first);
	});

	test('handles unsorted forecasts like a linear scan', () => {
		const weather = [entry(10), entry(8), entry(9)];
		expect(closestWeather(weather, new Date('2026-06-01T08:40:00'))?.time.getHours()).toBe(9);
		expect(closestWeather(weather, new Date('2026-06-01T10:10:00'))?.time.getHours()).toBe(10);
	});
});

describe('weatherWindow', () => {
	const weather = [entry(8), entry(9), entry(10), entry(11), entry(12)];

	test('keeps both ends of the window', () => {
		expect(weatherWindow(weather, weather[1].time, weather[3].time)).toEqual([
			weather[1],
			weather[2],
			weather[3]
		]);
	});

	test('handles empty input and inverted windows', () => {
		expect(weatherWindow([], new Date(), new Date())).toEqual([]);
		expect(weatherWindow(weather, weather[3].time, weather[1].time)).toEqual([]);
	});

	test('falls back to a filter for unsorted forecasts', () => {
		const unsorted = [entry(11), entry(9), entry(12), entry(8)];
		expect(weatherWindow(unsorted, unsorted[1].time, unsorted[0].time)).toEqual([
			unsorted[0],
			unsorted[1]
		]);
	});

	test('includes the hour a ride starts in, even off the hour', () => {
		const start = new Date('2026-06-01T10:15:00');
		const end = new Date('2026-06-01T10:45:00');
		// The 10:00 entry covers 10:00-11:00, so the ride overlaps it.
		expect(weatherWindow(weather, start, end)).toEqual([entry(10)]);
	});
});

describe('buildRouteConditions', () => {
	// straight east track, ~111 km
	const points = [
		{ lat: 0, lon: 0 },
		{ lat: 0, lon: 1 }
	];
	const cumulativeKm = [0, 111.19];
	const startTime = new Date('2026-06-01T08:00:00');
	const weather = [entry(8), entry(9), entry(10), entry(11), entry(12)];

	test('samples the route evenly with the riding heading', () => {
		const conditions = buildRouteConditions({
			points,
			cumulativeKm,
			startTime,
			pauses: [],
			weather,
			sampleCount: 3
		});

		expect(conditions).toHaveLength(3);
		expect(conditions[0].distanceKm).toBe(0);
		expect(conditions[1].distanceKm).toBeCloseTo(111.19 / 2, 5);
		expect(conditions[2].distanceKm).toBeCloseTo(111.19, 5);

		for (const condition of conditions) {
			expect(condition.heading).toBeCloseTo(90, 0); // heading east
			expect(condition.weather).toBeDefined();
		}
	});

	test('arrival times grow along the route', () => {
		const conditions = buildRouteConditions({
			points,
			cumulativeKm,
			startTime,
			pauses: [],
			weather,
			sampleCount: 3
		});

		expect(conditions[1].arrival.getTime()).toBeGreaterThan(conditions[0].arrival.getTime());
		expect(conditions[2].arrival.getTime()).toBeGreaterThan(conditions[1].arrival.getTime());
	});

	test('returns nothing for an empty route', () => {
		expect(
			buildRouteConditions({
				points: [],
				cumulativeKm: [],
				startTime,
				pauses: [],
				weather
			})
		).toEqual([]);
	});
});

describe('fetchWeatherFromOpenMeteo', () => {
	const hourly = (times: string[]) => ({
		utc_offset_seconds: 7200, // Europe/Berlin in summer
		hourly: {
			time: times,
			temperature_2m: times.map((_, i) => 15 + i),
			wind_speed_10m: times.map(() => 10),
			wind_direction_10m: times.map(() => 90),
			precipitation: times.map(() => 0),
			weather_code: times.map(() => 0)
		}
	});

	test('turns local wall-clock times into absolute instants', async () => {
		const { fetchFn } = mockFetch(
			hourly(['2026-07-01T13:00', '2026-07-01T14:00', '2026-07-01T15:00'])
		);

		const weather = await fetchWeatherFromOpenMeteo(
			52.5,
			13.4,
			new Date('2026-07-01T11:30:00Z'),
			new Date('2026-07-01T13:30:00Z'),
			fetchFn
		);

		expect(weather.map((w) => w.time.toISOString())).toEqual([
			'2026-07-01T11:00:00.000Z',
			'2026-07-01T12:00:00.000Z',
			'2026-07-01T13:00:00.000Z'
		]);
		expect(weather[1].temperature).toBe(16);
	});

	test('keeps the hour a ride starts in when departing off the hour', async () => {
		// 10:15 to 10:45 local (08:15Z to 08:45Z) falls inside the 10:00-11:00 hour.
		const start = new Date('2026-07-01T08:15:00Z');
		const end = new Date('2026-07-01T08:45:00Z');
		const { fetchFn } = mockFetch(
			hourly(['2026-07-01T09:00', '2026-07-01T10:00', '2026-07-01T11:00'])
		);

		const weather = await fetchWeatherFromOpenMeteo(52.5, 13.4, start, end, fetchFn);

		expect(weather.map((w) => w.time.toISOString())).toEqual(['2026-07-01T08:00:00.000Z']);
	});

	test('keeps the hours between a departure after local midnight and the arrival', async () => {
		// 00:30 to 03:00 local in Europe/Berlin: 22:30Z to 01:00Z.
		const start = new Date('2026-06-30T22:30:00Z');
		const end = new Date('2026-07-01T01:00:00Z');
		const { fetchFn, requestedUrl } = mockFetch(
			hourly([
				'2026-06-30T22:00',
				'2026-06-30T23:00',
				'2026-07-01T00:00',
				'2026-07-01T01:00',
				'2026-07-01T02:00',
				'2026-07-01T03:00',
				'2026-07-01T04:00'
			])
		);

		const weather = await fetchWeatherFromOpenMeteo(52.5, 13.4, start, end, fetchFn);

		expect(weather.map((w) => w.time.toISOString())).toEqual([
			'2026-06-30T22:00:00.000Z',
			'2026-06-30T23:00:00.000Z',
			'2026-07-01T00:00:00.000Z',
			'2026-07-01T01:00:00.000Z'
		]);
		// A buffer day on each side covers the location's local dates.
		expect(requestedUrl()).toContain('start_date=2026-06-29');
		expect(requestedUrl()).toContain('end_date=2026-07-02');
	});
});

describe('fetchSunTimesFromOpenMeteo', () => {
	test('converts local sun times and picks the local day', async () => {
		const { fetchFn } = mockFetch({
			utc_offset_seconds: 7200,
			daily: {
				time: ['2026-06-30', '2026-07-01', '2026-07-02'],
				sunrise: ['2026-06-30T04:50', '2026-07-01T04:51', '2026-07-02T04:52'],
				sunset: ['2026-06-30T21:30', '2026-07-01T21:29', '2026-07-02T21:28']
			}
		});

		// 00:30 local on July 1 is still June 30 in UTC.
		const sun = await fetchSunTimesFromOpenMeteo(
			52.5,
			13.4,
			new Date('2026-06-30T22:30:00Z'),
			fetchFn
		);

		expect(sun.sunrise.toISOString()).toBe('2026-07-01T02:51:00.000Z');
		expect(sun.sunset.toISOString()).toBe('2026-07-01T19:29:00.000Z');
	});
});

describe('summarizeWind', () => {
	function condition(wind?: RouteCondition['wind']): RouteCondition {
		return { distanceKm: 0, point: { lat: 0, lon: 0 }, arrival: new Date(), heading: 0, wind };
	}

	test('no samples is calm', () => {
		const summary = summarizeWind([]);

		expect(summary.sampled).toBe(0);
		expect(summary.netHeadwindKmh).toBe(0);
		expect(summary.label).toBe('calm');
	});

	test('conditions without wind are ignored', () => {
		expect(summarizeWind([condition()]).sampled).toBe(0);
	});

	test('a net headwind is averaged over the samples', () => {
		const summary = summarizeWind([
			condition({ headwind: 4, crosswind: 1, label: 'headwind' }),
			condition({ headwind: 8, crosswind: 3, label: 'headwind' })
		]);

		expect(summary.sampled).toBe(2);
		expect(summary.netHeadwindKmh).toBe(6);
		expect(summary.label).toBe('headwind');
	});

	test('a net tailwind is negative', () => {
		const summary = summarizeWind([condition({ headwind: -8, crosswind: 2, label: 'tailwind' })]);

		expect(summary.netHeadwindKmh).toBe(-8);
		expect(summary.label).toBe('tailwind');
	});

	test('a strong crosswind is labelled as one', () => {
		const summary = summarizeWind([condition({ headwind: 0, crosswind: 8, label: 'crosswind' })]);

		expect(summary.label).toBe('crosswind');
	});

	test('a strong crosswind outranks a weak headwind', () => {
		const summary = summarizeWind([condition({ headwind: 2, crosswind: 30, label: 'crosswind' })]);

		expect(summary.label).toBe('crosswind');
	});

	test('a weak wind is calm', () => {
		const summary = summarizeWind([condition({ headwind: 1, crosswind: 1, label: 'crosswind' })]);

		expect(summary.label).toBe('calm');
	});

	test('cancelling headwind and tailwind is mixed, not calm', () => {
		const summary = summarizeWind([
			condition({ headwind: 10, crosswind: 0, label: 'headwind' }),
			condition({ headwind: -10, crosswind: 0, label: 'tailwind' })
		]);

		expect(summary.netHeadwindKmh).toBe(0);
		expect(summary.meanSpeedKmh).toBe(10);
		expect(summary.label).toBe('mixed');
	});
});
