/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { buildRouteConditions, closestWeather, windComponent, type WeatherData } from './weather';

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

describe('closestWeather', () => {
	test('picks the hourly entry nearest in time', () => {
		const weather = [entry(8), entry(9), entry(10)];
		expect(closestWeather(weather, new Date('2026-06-01T09:20:00'))?.time.getHours()).toBe(9);
		expect(closestWeather(weather, new Date('2026-06-01T09:50:00'))?.time.getHours()).toBe(10);
		expect(closestWeather([], new Date())).toBeUndefined();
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
