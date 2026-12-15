/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { summarizeElevation } from './gpx';

describe('summarizeElevation', () => {
	test('reports range, ascent and descent', () => {
		const summary = summarizeElevation([
			{ lat: 0, lon: 0, ele: 100 },
			{ lat: 0, lon: 0, ele: 150 },
			{ lat: 0, lon: 0, ele: 120 },
			{ lat: 0, lon: 0, ele: 170 }
		]);

		expect(summary.hasElevation).toBe(true);
		expect(summary.min).toBe(100);
		expect(summary.max).toBe(170);
		expect(summary.gain).toBe(100); // 50 + 50
		expect(summary.loss).toBe(30);
	});

	test('ignores points without elevation', () => {
		const summary = summarizeElevation([
			{ lat: 0, lon: 0 },
			{ lat: 0, lon: 0, ele: 200 },
			{ lat: 0, lon: 0 },
			{ lat: 0, lon: 0, ele: 210 }
		]);

		expect(summary.gain).toBe(10);
		expect(summary.min).toBe(200);
		expect(summary.max).toBe(210);
	});

	test('reports no elevation when the track has none', () => {
		expect(summarizeElevation([{ lat: 0, lon: 0 }])).toEqual({
			hasElevation: false,
			min: 0,
			max: 0,
			gain: 0,
			loss: 0
		});
	});
});
