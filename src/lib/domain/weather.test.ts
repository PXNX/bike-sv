/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
	buildRouteConditions,
	closestWeather,
	getWeatherDescription,
	weatherWindow,
	windComponent,
	type WeatherData
} from './weather';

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
