/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { analyzeTrip, compareDepartures, summarizeWeather } from './analysis';
import type { ParsedGPX } from './gpx';
import type { WeatherData } from './weather';

function makeGpx(totalKm: number): ParsedGPX {
	return {
		points: [
			{ lat: 0, lon: 0 },
			{ lat: 0, lon: 1 }
		],
		cumulativeKm: [0, totalKm],
		totalDistanceKm: totalKm,
		bounds: { minLat: 0, maxLat: 0, minLon: 0, maxLon: 1 },
		elevation: { hasElevation: false, min: 0, max: 0, gain: 0, loss: 0 }
	};
}

const hour = (h: number, overrides: Partial<WeatherData> = {}): WeatherData => ({
	time: new Date(2026, 5, 1, h),
	temperature: 18,
	windSpeed: 10,
	windDirection: 0,
	precipitation: 0,
	weatherCode: 0,
	...overrides
});

const sun = {
	sunrise: new Date(2026, 5, 1, 6),
	sunset: new Date(2026, 5, 1, 20)
};

describe('analyzeTrip', () => {
	const weather = Array.from({ length: 24 }, (_, h) => hour(h));

	test('plans the ride and reports daylight', () => {
		const analysis = analyzeTrip({
			gpx: makeGpx(100),
			startTime: new Date(2026, 5, 1, 10),
			pauses: [],
			averageSpeedKmh: 20,
			weather,
			sun
		});

		expect(analysis.plan.arrival.getHours()).toBe(15);
		expect(analysis.daylight.startsBeforeSunrise).toBe(false);
		expect(analysis.daylight.arrivesAfterSunset).toBe(false);
		expect(analysis.daylight.daylightMinutes).toBe(300);
		expect(analysis.windowWeather.length).toBe(6); // 10:00 through 15:00
	});

	test('flags a ride that ends after sunset', () => {
		const analysis = analyzeTrip({
			gpx: makeGpx(100),
			startTime: new Date(2026, 5, 1, 18),
			pauses: [],
			averageSpeedKmh: 20,
			weather,
			sun
		});

		expect(analysis.daylight.arrivesAfterSunset).toBe(true);
		expect(analysis.daylight.daylightMinutes).toBe(120); // 18:00-20:00
	});

	test('keeps the forecast order for unsorted weather', () => {
		const shuffled = [hour(12), hour(10), hour(11), hour(13), hour(9)];
		const analysis = analyzeTrip({
			gpx: makeGpx(100),
			startTime: new Date(2026, 5, 1, 10),
			pauses: [],
			averageSpeedKmh: 20,
			weather: shuffled,
			sun
		});

		expect(analysis.windowWeather.map((w) => w.time.getHours())).toEqual([12, 10, 11, 13]);
	});
});

describe('summarizeWeather', () => {
	test('reports extremes and the first rain', () => {
		const entries = [
			hour(10, { temperature: 12, windSpeed: 5 }),
			hour(11, { temperature: 20, windSpeed: 25, precipitation: 0.5, weatherCode: 61 }),
			hour(12, { temperature: 16, windSpeed: 10, precipitation: 1, weatherCode: 63 })
		];

		const summary = summarizeWeather(entries);
		expect(summary.hourlyEntries).toBe(3);
		expect(summary.minTemperature).toBe(12);
		expect(summary.maxTemperature).toBe(20);
		expect(summary.maxWind).toBe(25);
		expect(summary.totalPrecipitation).toBe(1.5);
		expect(summary.worstWeatherCode).toBe(63);
		expect(summary.firstRain?.getHours()).toBe(11);
	});

	test('handles no entries', () => {
		expect(summarizeWeather([])).toEqual({
			hourlyEntries: 0,
			minTemperature: null,
			maxTemperature: null,
			maxWind: null,
			totalPrecipitation: 0,
			worstWeatherCode: 0,
			firstRain: null
		});
	});
});

describe('compareDepartures', () => {
	test('recommends the dry departure', () => {
		const weather = [
			hour(10, { precipitation: 2 }),
			hour(11, { precipitation: 2 }),
			hour(12),
			hour(13)
		];

		const options = compareDepartures({
			gpx: makeGpx(10), // 30 minutes at 20 km/h
			pauses: [],
			averageSpeedKmh: 20,
			weather,
			sun,
			from: new Date(2026, 5, 1, 10),
			stepMinutes: 60,
			count: 3
		});

		expect(options).toHaveLength(3);
		expect(options.filter((o) => o.recommended)).toHaveLength(1);
		expect(options.find((o) => o.recommended)?.departure.getHours()).toBe(12);
	});

	test('returns nothing without a forecast', () => {
		expect(
			compareDepartures({
				gpx: makeGpx(10),
				pauses: [],
				averageSpeedKmh: 20,
				weather: [],
				sun,
				from: new Date(2026, 5, 1, 10)
			})
		).toEqual([]);
	});
});
