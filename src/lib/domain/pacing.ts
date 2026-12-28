import type { TrackPoint } from './gpx';

// Grade-adjusted pacing: a rider keeps roughly the same effort, so the speed
// drops on climbs and rises on descents. The profile turns that into a speed
// factor per distance along the track, which planTrip integrates.

export interface PacingOptions {
	/** Half-width of the window the gradient is measured over, in km. */
	windowKm?: number;
	/** Fraction of speed lost per percent of climb. */
	climbPenalty?: number;
	/** Fraction of speed gained per percent of descent. */
	descendBonus?: number;
	minFactor?: number;
	maxFactor?: number;
}

export interface PacingProfile {
	hasElevation: boolean;
	/** Gradient in percent at a distance along the route (positive is uphill). */
	gradeAt(distanceKm: number): number;
	/** Speed multiplier at a distance: below 1 uphill, above 1 downhill. */
	speedFactorAt(distanceKm: number): number;
}

const DEFAULTS = {
	windowKm: 0.25,
	climbPenalty: 0.08,
	descendBonus: 0.05,
	minFactor: 0.4,
	maxFactor: 1.35
} as const;

/**
 * Build a pacing profile from a track. Points without elevation are skipped;
 * the profile is flat (`hasElevation: false`) when the track has none at all.
 */
export function createPacingProfile(
	points: TrackPoint[],
	cumulativeKm: number[],
	options: PacingOptions = {}
): PacingProfile {
	const windowKm = options.windowKm ?? DEFAULTS.windowKm;
	const climbPenalty = options.climbPenalty ?? DEFAULTS.climbPenalty;
	const descendBonus = options.descendBonus ?? DEFAULTS.descendBonus;
	const minFactor = options.minFactor ?? DEFAULTS.minFactor;
	const maxFactor = options.maxFactor ?? DEFAULTS.maxFactor;

	// Elevation samples only, ascending by distance (the track is in order).
	// Points that share a distance (duplicate track points) are merged into
	// one sample (true mean) so the elevation never jumps vertically.
	const distances: number[] = [];
	const elevations: number[] = [];
	const elevationSums: number[] = [];
	const elevationCounts: number[] = [];
	for (let i = 0; i < points.length; i++) {
		const ele = points[i].ele;
		if (ele === undefined || Number.isNaN(ele)) continue;

		const distance = cumulativeKm[i];
		const last = distances.length - 1;
		if (last >= 0 && distance <= distances[last]) {
			elevationSums[last] += ele;
			elevationCounts[last] += 1;
			elevations[last] = elevationSums[last] / elevationCounts[last];
			continue;
		}
		distances.push(distance);
		elevations.push(ele);
		elevationSums.push(ele);
		elevationCounts.push(1);
	}

	const hasElevation = distances.length >= 2;
	const totalKm = cumulativeKm.length > 0 ? cumulativeKm[cumulativeKm.length - 1] : 0;

	/** Linear elevation at `distanceKm`, clamped to the ends of the track. */
	function elevationAt(distanceKm: number): number | null {
		if (!hasElevation) return null;
		if (distanceKm <= distances[0]) return elevations[0];
		const last = distances.length - 1;
		if (distanceKm >= distances[last]) return elevations[last];

		let lo = 1;
		let hi = last;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (distances[mid] < distanceKm) lo = mid + 1;
			else hi = mid;
		}

		const span = distances[lo] - distances[lo - 1];
		const t = span === 0 ? 0 : (distanceKm - distances[lo - 1]) / span;
		return elevations[lo - 1] + (elevations[lo] - elevations[lo - 1]) * t;
	}

	function gradeAt(distanceKm: number): number {
		if (!hasElevation) return 0;

		const from = Math.max(0, distanceKm - windowKm);
		const to = Math.min(totalKm, distanceKm + windowKm);
		const spanKm = to - from;
		if (spanKm <= 0) return 0;

		const rise = elevationAt(to)! - elevationAt(from)!;
		return (rise / (spanKm * 1000)) * 100;
	}

	function speedFactorAt(distanceKm: number): number {
		const grade = gradeAt(distanceKm);
		const factor = grade >= 0 ? 1 - climbPenalty * grade : 1 + descendBonus * -grade;
		return Math.min(maxFactor, Math.max(minFactor, factor));
	}

	return { hasElevation, gradeAt, speedFactorAt };
}

/**
 * The speed factor of a track, or undefined when it has no elevation data.
 * Convenience for callers that only feed `planTrip`'s `speedFactorAt`.
 */
export function createSpeedFactor(
	points: TrackPoint[],
	cumulativeKm: number[]
): ((distanceKm: number) => number) | undefined {
	const profile = createPacingProfile(points, cumulativeKm);
	return profile.hasElevation ? profile.speedFactorAt : undefined;
}

/** True when the speed factor actually leaves 1 somewhere on the route. */
export function speedFactorVaries(
	speedFactorAt: (distanceKm: number) => number,
	totalKm: number
): boolean {
	if (!(totalKm > 0)) return false;
	const samples = Math.max(1, Math.ceil(totalKm / 0.5));
	for (let i = 0; i <= samples; i++) {
		const distanceKm = (totalKm * i) / samples;
		if (Math.abs(speedFactorAt(distanceKm) - 1) > 0.01) return true;
	}
	return false;
}
