/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { simplifyTrack, summarizeElevation, type TrackPoint } from './gpx';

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

const METERS_PER_DEGREE = 111_320;

/** Deterministic smooth loop with sub-tolerance jitter, like a noisy GPS log. */
function makeNoisyTrack(count: number, noiseMeters = 2): TrackPoint[] {
	const points: TrackPoint[] = [];
	let seed = 12345;
	const random = () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
	const lonScale = METERS_PER_DEGREE * Math.cos(48 * (Math.PI / 180));

	for (let i = 0; i < count; i++) {
		const angle = (i / count) * Math.PI * 4;
		points.push({
			lat: 48 + Math.sin(angle) * 0.01 + ((random() - 0.5) * noiseMeters) / METERS_PER_DEGREE,
			lon: 11 + Math.cos(angle) * 0.02 + ((random() - 0.5) * noiseMeters) / lonScale,
			ele: 500 + (i % 50),
			time: new Date(i * 1000)
		});
	}

	return points;
}

/** Distance in metres from `p` to the segment `a`-`b` (local flat projection). */
function distanceToSegment(p: TrackPoint, a: TrackPoint, b: TrackPoint): number {
	const scaleX = METERS_PER_DEGREE * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
	const ax = a.lon * scaleX;
	const ay = a.lat * METERS_PER_DEGREE;
	const dx = b.lon * scaleX - ax;
	const dy = b.lat * METERS_PER_DEGREE - ay;
	const px = p.lon * scaleX - ax;
	const py = p.lat * METERS_PER_DEGREE - ay;

	const lengthSq = dx * dx + dy * dy;
	let t = lengthSq === 0 ? 0 : (px * dx + py * dy) / lengthSq;
	t = Math.max(0, Math.min(1, t));

	const ex = px - t * dx;
	const ey = py - t * dy;
	return Math.sqrt(ex * ex + ey * ey);
}

function deviationFromPolyline(p: TrackPoint, polyline: TrackPoint[]): number {
	let min = Infinity;
	for (let i = 0; i < polyline.length - 1; i++) {
		const distance = distanceToSegment(p, polyline[i], polyline[i + 1]);
		if (distance < min) min = distance;
	}
	return min;
}

describe('simplifyTrack', () => {
	test('keeps the first and last original point objects', () => {
		const points: TrackPoint[] = [
			{ lat: 48, lon: 11, ele: 100 },
			{ lat: 48.0001, lon: 11.0001, ele: 101 },
			{ lat: 48.0002, lon: 11.0002, ele: 102 },
			{ lat: 48.0003, lon: 11.0003, ele: 103 }
		];

		const simplified = simplifyTrack(points);

		expect(simplified[0]).toBe(points[0]);
		expect(simplified[simplified.length - 1]).toBe(points[points.length - 1]);
	});

	test('shrinks a dense noisy 20k-point track dramatically', () => {
		const points = makeNoisyTrack(20_000);
		const simplified = simplifyTrack(points, 3);

		expect(simplified.length).toBeLessThan(points.length / 10);
		expect(simplified.length).toBeGreaterThan(2);
		// Kept points are the original objects, with elevation and time intact.
		expect(simplified[0]).toBe(points[0]);
		expect(simplified[simplified.length - 1]).toBe(points[points.length - 1]);
		for (const point of simplified) {
			expect(points).toContain(point);
			expect(point.ele).toBeDefined();
			expect(point.time).toBeInstanceOf(Date);
		}
	});

	test('keeps every original point within the tolerance of the simplified line', () => {
		const tolerance = 3;
		const points = makeNoisyTrack(2000);
		const simplified = simplifyTrack(points, tolerance);

		for (const point of points) {
			expect(deviationFromPolyline(point, simplified)).toBeLessThanOrEqual(tolerance + 1e-3);
		}
	});
});
