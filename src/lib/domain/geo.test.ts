/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
	bearing,
	calculateBounds,
	cumulativeDistances,
	haversineDistance,
	pointAtDistance
} from './geo';

const munich = { lat: 48.1372, lon: 11.5756 };
const berlin = { lat: 52.52, lon: 13.405 };

describe('haversineDistance', () => {
	test('is zero for the same point', () => {
		expect(haversineDistance(munich, munich)).toBe(0);
	});

	test('matches the known Munich-Berlin great-circle distance', () => {
		expect(haversineDistance(munich, berlin)).toBeCloseTo(504, 0);
	});

	test('one degree of latitude is about 111.2 km', () => {
		expect(haversineDistance({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111.19, 1);
	});
});

describe('bearing', () => {
	const origin = { lat: 0, lon: 0 };

	test('cardinal directions', () => {
		expect(bearing(origin, { lat: 1, lon: 0 })).toBeCloseTo(0, 0);
		expect(bearing(origin, { lat: 0, lon: 1 })).toBeCloseTo(90, 0);
		expect(bearing(origin, { lat: -1, lon: 0 })).toBeCloseTo(180, 0);
		expect(bearing(origin, { lat: 0, lon: -1 })).toBeCloseTo(270, 0);
	});
});

describe('cumulativeDistances', () => {
	test('starts at zero and sums segment lengths', () => {
		const points = [munich, berlin, { lat: 53.55, lon: 9.99 }];
		const cumulative = cumulativeDistances(points);
		expect(cumulative[0]).toBe(0);
		expect(cumulative[1]).toBeCloseTo(haversineDistance(munich, berlin), 10);
		expect(cumulative[2]).toBeCloseTo(cumulative[1] + haversineDistance(berlin, points[2]), 10);
	});

	test('handles empty and single-point tracks', () => {
		expect(cumulativeDistances([])).toEqual([]);
		expect(cumulativeDistances([munich])).toEqual([0]);
	});

	test('matches the per-segment haversine sum exactly', () => {
		const points = [munich, { lat: 48.8, lon: 12.1 }, berlin, { lat: 53.55, lon: 9.99 }];
		const cumulative = cumulativeDistances(points);
		let total = 0;
		for (let i = 1; i < points.length; i++) {
			total += haversineDistance(points[i - 1], points[i]);
			expect(cumulative[i]).toBe(total);
		}
	});
});

describe('calculateBounds', () => {
	test('finds the extremes', () => {
		expect(calculateBounds([munich, berlin])).toEqual({
			minLat: munich.lat,
			maxLat: berlin.lat,
			minLon: munich.lon,
			maxLon: berlin.lon
		});
	});

	test('is infinite for an empty track', () => {
		const bounds = calculateBounds([]);
		expect(bounds.minLat).toBe(Infinity);
		expect(bounds.maxLat).toBe(-Infinity);
	});
});

describe('pointAtDistance', () => {
	// 1 degree of latitude, straight north
	const points = [
		{ lat: 0, lon: 0 },
		{ lat: 1, lon: 0 }
	];
	const cumulative = cumulativeDistances(points);
	const total = cumulative[1];

	test('returns the ends', () => {
		expect(pointAtDistance(points, cumulative, 0)).toEqual({ lat: 0, lon: 0 });
		expect(pointAtDistance(points, cumulative, total)?.lat).toBeCloseTo(1, 10);
	});

	test('interpolates in between', () => {
		const mid = pointAtDistance(points, cumulative, total / 2);
		expect(mid?.lat).toBeCloseTo(0.5, 6);
	});

	test('clamps outside the track', () => {
		expect(pointAtDistance(points, cumulative, -5)).toEqual({ lat: 0, lon: 0 });
		expect(pointAtDistance(points, cumulative, total + 5)?.lat).toBeCloseTo(1, 10);
	});

	test('handles empty tracks and zero-length segments', () => {
		expect(pointAtDistance([], [], 1)).toBeNull();

		const duplicate = [
			{ lat: 5, lon: 5 },
			{ lat: 5, lon: 5 },
			{ lat: 6, lon: 5 }
		];
		const dupCumulative = cumulativeDistances(duplicate);
		const point = pointAtDistance(duplicate, dupCumulative, 0);
		expect(point).toEqual({ lat: 5, lon: 5 });
	});
});
