/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { estimateArrivalTime, formatDuration, planTrip, type Pause } from './trip';

const start = new Date('2026-06-01T08:00:00Z');
const pauseAt = (distanceKm: number, durationMinutes: number): Pause => ({
	distanceKm,
	durationMinutes,
	point: { lat: 0, lon: 0 }
});

describe('planTrip', () => {
	test('without pauses the arrival is start + distance / speed', () => {
		const plan = planTrip(40, start, [], 20);
		expect(plan.arrival.getTime() - start.getTime()).toBe(2 * 60 * 60 * 1000);
		expect(plan.segments).toHaveLength(1);
		expect(plan.pausedMinutes).toBe(0);
		expect(plan.movingMinutes).toBe(120);
	});

	test('pauses add travel time and pause time', () => {
		const plan = planTrip(40, start, [pauseAt(10, 30)], 20);
		// 10 km = 30 min, pause 30 min, 30 km = 90 min
		expect(plan.arrival.getTime() - start.getTime()).toBe(150 * 60 * 1000);
		expect(plan.pausedMinutes).toBe(30);
		expect(plan.movingMinutes).toBe(120);
		expect(plan.totalMinutes).toBe(150);
		expect(plan.segments).toHaveLength(2);
	});

	test('sorts pauses and clamps them to the route', () => {
		const plan = planTrip(20, start, [pauseAt(15, 10), pauseAt(5, 5), pauseAt(999, 1)], 20);
		const distances = plan.segments.map((s) => s.distanceKm);
		expect(distances).toEqual([5, 15, 20, 20]);
	});

	test('handles a zero-distance route', () => {
		const plan = planTrip(0, start, [], 20);
		expect(plan.arrival).toEqual(start);
	});
});

describe('estimateArrivalTime', () => {
	test('includes only pauses before the given distance', () => {
		const pauses = [pauseAt(10, 30), pauseAt(30, 15)];

		const at20 = estimateArrivalTime(start, 20, pauses, 20);
		expect(at20.getTime() - start.getTime()).toBe(90 * 60 * 1000); // 60 travel + 30 pause

		const at40 = estimateArrivalTime(start, 40, pauses, 20);
		expect(at40.getTime() - start.getTime()).toBe(165 * 60 * 1000); // 120 travel + 45 pause
	});
});

describe('formatDuration', () => {
	test('formats hours and minutes', () => {
		expect(formatDuration(45)).toBe('45m');
		expect(formatDuration(60)).toBe('1h 0m');
		expect(formatDuration(95.4)).toBe('1h 35m');
	});
});
