/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { findRainWindows, rideAlerts } from './alerts';
import type { WeatherData } from './weather';

const HOUR = 3_600_000;
const at = (hour: number) => new Date(Date.UTC(2026, 5, 1, hour));

function entry(hour: number, overrides: Partial<WeatherData> = {}): WeatherData {
	return {
		time: at(hour),
		temperature: 15,
		windSpeed: 10,
		windDirection: 0,
		precipitation: 0,
		weatherCode: 0,
		...overrides
	};
}

describe('findRainWindows', () => {
	test('no entries means no windows', () => {
		expect(findRainWindows([])).toEqual([]);
	});

	test('dry hours mean no windows', () => {
		expect(findRainWindows([entry(8), entry(9), entry(10)])).toEqual([]);
	});

	test('contiguous wet hours merge into one window', () => {
		const windows = findRainWindows([
			entry(8, { precipitation: 0.5 }),
			entry(9, { precipitation: 1.5 }),
			entry(10, { precipitation: 0.2 })
		]);

		expect(windows).toHaveLength(1);
		expect(windows[0].start).toEqual(at(8));
		expect(windows[0].end).toEqual(new Date(at(10).getTime() + HOUR));
		expect(windows[0].hours).toBe(3);
		expect(windows[0].totalPrecipitation).toBeCloseTo(2.2);
		expect(windows[0].maxPrecipitation).toBe(1.5);
	});

	test('a dry hour splits the windows', () => {
		const windows = findRainWindows([
			entry(8, { precipitation: 1 }),
			entry(9),
			entry(10, { precipitation: 1 })
		]);

		expect(windows).toHaveLength(2);
		expect(windows.map((w) => w.hours)).toEqual([1, 1]);
	});

	test('unsorted input is sorted first', () => {
		const windows = findRainWindows([
			entry(9, { precipitation: 1 }),
			entry(8, { precipitation: 1 })
		]);

		expect(windows).toHaveLength(1);
		expect(windows[0].start).toEqual(at(8));
	});

	test('the threshold decides what counts as rain', () => {
		const entries = [entry(8, { precipitation: 0.05 })];
		expect(findRainWindows(entries)).toEqual([]);
		expect(findRainWindows(entries, 0.01)).toHaveLength(1);
		// Exactly at the default threshold counts as rain.
		expect(findRainWindows([entry(8, { precipitation: 0.1 })])).toHaveLength(1);
	});
});

describe('rideAlerts', () => {
	test('no entries or clear weather means no alerts', () => {
		expect(rideAlerts([])).toEqual([]);
		expect(rideAlerts([entry(8), entry(9)])).toEqual([]);
	});

	test('thunderstorms are the top danger', () => {
		const alerts = rideAlerts([
			entry(8, { weatherCode: 96, precipitation: 1 }),
			entry(9, { weatherCode: 3 })
		]);

		expect(alerts[0].kind).toBe('thunderstorm');
		expect(alerts[0].severity).toBe('danger');
		expect(alerts[0].at).toEqual(at(8));
	});

	test('alerts are ranked by severity', () => {
		const alerts = rideAlerts([
			entry(8, { temperature: 35 }),
			entry(9, { windSpeed: 45 }),
			entry(10, { precipitation: 3, weatherCode: 95 })
		]);

		expect(alerts.map((a) => a.kind)).toEqual([
			'thunderstorm',
			'heavy-rain',
			'strong-wind',
			'heat'
		]);
		expect(alerts.map((a) => a.severity)).toEqual(['danger', 'warning', 'warning', 'info']);
	});

	test('light rain alone is an info alert with the total', () => {
		const alerts = rideAlerts([entry(8, { precipitation: 0.4 }), entry(9, { precipitation: 0.6 })]);

		expect(alerts).toHaveLength(1);
		expect(alerts[0].kind).toBe('rain');
		expect(alerts[0].severity).toBe('info');
		expect(alerts[0].detail).toContain('1.0 mm');
	});

	test('freezing temperatures warn about ice', () => {
		const alerts = rideAlerts([entry(8, { temperature: -2 })]);

		expect(alerts.map((a) => a.kind)).toEqual(['freezing']);
		expect(alerts[0].severity).toBe('warning');
	});

	test('custom thresholds are honoured', () => {
		const alerts = rideAlerts([entry(8, { windSpeed: 25 })], { windWarningKmh: 20 });
		expect(alerts.map((a) => a.kind)).toEqual(['strong-wind']);
	});

	test('alerts use the earliest forecast hour regardless of order', () => {
		const alerts = rideAlerts([entry(12, { weatherCode: 95 }), entry(10, { weatherCode: 96 })]);

		expect(alerts[0].kind).toBe('thunderstorm');
		expect(alerts[0].at).toEqual(at(10));
	});
});
