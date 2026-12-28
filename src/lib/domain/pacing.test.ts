/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { createPacingProfile, createSpeedFactor, speedFactorVaries } from './pacing';
import type { TrackPoint } from './gpx';

/** A straight track with one elevation per point, `stepKm` apart. */
function track(elevations: (number | undefined)[], stepKm = 1) {
	const points: TrackPoint[] = elevations.map((ele, i) => ({ lat: 0, lon: i * 0.01, ele }));
	const cumulativeKm = elevations.map((_, i) => i * stepKm);
	return { points, cumulativeKm };
}

describe('createPacingProfile', () => {
	test('a track without elevation is flat', () => {
		const { points, cumulativeKm } = track([undefined, undefined, undefined]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.hasElevation).toBe(false);
		expect(profile.gradeAt(1)).toBe(0);
		expect(profile.speedFactorAt(1)).toBe(1);
	});

	test('a flat track keeps full speed', () => {
		const { points, cumulativeKm } = track([100, 100, 100, 100]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.hasElevation).toBe(true);
		expect(profile.gradeAt(2)).toBe(0);
		expect(profile.speedFactorAt(2)).toBe(1);
	});

	test('a steady climb has a positive grade and slows the rider', () => {
		// 20 m up per km is a 2% climb.
		const { points, cumulativeKm } = track([0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.gradeAt(5)).toBeCloseTo(2, 5);
		expect(profile.speedFactorAt(5)).toBeCloseTo(0.84, 5);
	});

	test('a steep climb is clamped at the minimum factor', () => {
		// 100 m up per km is a 10% climb: 1 - 0.08 * 10 = 0.2, clamped to 0.4.
		const { points, cumulativeKm } = track([0, 100, 200, 300]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.gradeAt(2)).toBeCloseTo(10, 5);
		expect(profile.speedFactorAt(2)).toBe(0.4);
	});

	test('a descent has a negative grade and speeds the rider up', () => {
		const { points, cumulativeKm } = track([200, 180, 160, 140, 120, 100]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.gradeAt(2.5)).toBeCloseTo(-2, 5);
		expect(profile.speedFactorAt(2.5)).toBeCloseTo(1.1, 5);
	});

	test('a steep descent is clamped at the maximum factor', () => {
		const { points, cumulativeKm } = track([400, 300, 200, 100]);
		const profile = createPacingProfile(points, cumulativeKm);

		expect(profile.speedFactorAt(2)).toBe(1.35);
	});

	test('the grade at the ends uses the available half window', () => {
		const { points, cumulativeKm } = track([0, 20, 40, 60]);
		const profile = createPacingProfile(points, cumulativeKm);

		// Linear climb: the half window at the start still measures 2%.
		expect(profile.gradeAt(0)).toBeCloseTo(2, 5);
		expect(profile.gradeAt(3)).toBeCloseTo(2, 5);
	});

	test('honours custom penalties and clamps', () => {
		const { points, cumulativeKm } = track([0, 20, 40, 60]);
		const profile = createPacingProfile(points, cumulativeKm, {
			climbPenalty: 0.2,
			minFactor: 0.1
		});

		expect(profile.speedFactorAt(2)).toBeCloseTo(0.6, 5);
	});

	test('merges duplicate-distance samples instead of making a cliff', () => {
		const points: TrackPoint[] = [
			{ lat: 0, lon: 0, ele: 100 },
			{ lat: 0, lon: 0, ele: 200 },
			{ lat: 0, lon: 0.01, ele: 200 }
		];
		const profile = createPacingProfile(points, [1, 1, 2]);

		// Equal distances average to 150 m, then rise 50 m over 1 km: 5% in
		// the middle of the segment (a duplicate sample used to jump 40%).
		expect(profile.gradeAt(1.5)).toBeCloseTo(5, 5);
	});

	test('averages three duplicate-distance samples with a true mean', () => {
		const points: TrackPoint[] = [
			{ lat: 0, lon: 0, ele: 90 },
			{ lat: 0, lon: 0, ele: 120 },
			{ lat: 0, lon: 0, ele: 150 },
			{ lat: 0, lon: 0.01, ele: 180 }
		];
		const profile = createPacingProfile(points, [1, 1, 1, 2]);

		// Mean of 90, 120, 150 is 120; then 180 over 1 km: 6%.
		expect(profile.gradeAt(1.5)).toBeCloseTo(6, 5);
	});
});

describe('createSpeedFactor', () => {
	test('is undefined without elevation data', () => {
		const { points, cumulativeKm } = track([undefined, undefined]);
		expect(createSpeedFactor(points, cumulativeKm)).toBeUndefined();
	});

	test('returns the profile factor with elevation data', () => {
		const { points, cumulativeKm } = track([0, 20, 40, 60]);
		const factor = createSpeedFactor(points, cumulativeKm);

		expect(factor).toBeFunction();
		expect(factor!(2)).toBeCloseTo(0.84, 5);
	});
});

describe('speedFactorVaries', () => {
	test('is false for a flat profile', () => {
		expect(speedFactorVaries(() => 1, 20)).toBe(false);
		expect(speedFactorVaries(() => 1, 0)).toBe(false);
	});

	test('is true when the factor leaves 1 somewhere', () => {
		expect(speedFactorVaries((km) => (km < 5 ? 0.8 : 1), 20)).toBe(true);
	});
});
