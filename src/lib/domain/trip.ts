import type { LatLon } from './geo';

export interface TripSegment {
	distanceKm: number;
	startTime: Date;
	endTime: Date;
	point: LatLon;
}

export interface Pause {
	distanceKm: number;
	durationMinutes: number;
	point: LatLon;
}

export interface TripPlan {
	segments: TripSegment[];
	arrival: Date;
	movingMinutes: number;
	pausedMinutes: number;
	totalMinutes: number;
}

export const DEFAULT_AVERAGE_SPEED_KMH = 20; // Average cycling speed

export interface PlanOptions {
	/** Speed multiplier at a distance, e.g. from the route gradient. */
	speedFactorAt?: (distanceKm: number) => number;
}

/**
 * Minutes to travel from `fromKm` to `toKm`. With a speed factor the segment
 * is split into small steps and each step's speed is read at its middle;
 * without one the speed is constant.
 */
function travelMinutes(
	fromKm: number,
	toKm: number,
	averageSpeedKmh: number,
	options?: PlanOptions
): number {
	const distanceKm = toKm - fromKm;
	if (distanceKm <= 0) return 0;
	if (averageSpeedKmh <= 0) return Infinity;

	const factorAt = options?.speedFactorAt;
	if (!factorAt) return (distanceKm / averageSpeedKmh) * 60;

	const stepKm = 0.5;
	const steps = Math.max(1, Math.ceil(distanceKm / stepKm));
	const lengthKm = distanceKm / steps;

	let minutes = 0;
	for (let i = 0; i < steps; i++) {
		const speed = Math.max(1, averageSpeedKmh * factorAt(fromKm + (i + 0.5) * lengthKm));
		minutes += (lengthKm / speed) * 60;
	}
	return minutes;
}

/**
 * Build the timeline of a ride: travel between pauses at an average speed
 * (grade-adjusted when a speed factor is given), plus the pause time.
 * Pauses are sorted and clamped to the route.
 */
export function planTrip(
	totalDistanceKm: number,
	startTime: Date,
	pauses: Pause[],
	averageSpeedKmh = DEFAULT_AVERAGE_SPEED_KMH,
	endPoint: LatLon = { lat: 0, lon: 0 },
	options?: PlanOptions
): TripPlan {
	const sortedPauses = pauses.toSorted((a, b) => a.distanceKm - b.distanceKm);
	const segments: TripSegment[] = [];

	let currentTime = new Date(startTime);
	let lastDistance = 0;
	let movingMinutes = 0;
	let pausedMinutes = 0;

	for (const pause of sortedPauses) {
		const distanceKm = Math.min(Math.max(pause.distanceKm, lastDistance), totalDistanceKm);
		const travelMinutesForSegment = travelMinutes(
			lastDistance,
			distanceKm,
			averageSpeedKmh,
			options
		);
		const endTime = new Date(currentTime.getTime() + travelMinutesForSegment * 60_000);

		segments.push({
			distanceKm,
			startTime: new Date(currentTime),
			endTime,
			point: pause.point
		});

		movingMinutes += travelMinutesForSegment;
		pausedMinutes += pause.durationMinutes;
		currentTime = new Date(endTime.getTime() + pause.durationMinutes * 60_000);
		lastDistance = distanceKm;
	}

	const remainingMinutes = travelMinutes(lastDistance, totalDistanceKm, averageSpeedKmh, options);
	const arrival = new Date(currentTime.getTime() + remainingMinutes * 60_000);

	segments.push({
		distanceKm: totalDistanceKm,
		startTime: new Date(currentTime),
		endTime: arrival,
		point: endPoint
	});
	movingMinutes += remainingMinutes;

	return {
		segments,
		arrival,
		movingMinutes,
		pausedMinutes,
		totalMinutes: movingMinutes + pausedMinutes
	};
}

/** Estimated time at a given distance, including pauses that happen before it. */
export function estimateArrivalTime(
	startTime: Date,
	distanceKm: number,
	pauses: Pause[],
	averageSpeedKmh = DEFAULT_AVERAGE_SPEED_KMH,
	options?: PlanOptions
): Date {
	// Plan the ride up to the distance: the same segmentation as the full
	// plan, so both ETAs agree on a graded route.
	const pausesBefore = pauses.filter((pause) => pause.distanceKm <= distanceKm);
	return planTrip(distanceKm, startTime, pausesBefore, averageSpeedKmh, undefined, options).arrival;
}

// Creating Intl formatters is expensive; share one per format.
const timeFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dateFormatter = new Intl.DateTimeFormat('en-US', {
	year: 'numeric',
	month: 'short',
	day: 'numeric'
});

export function formatTime(date: Date): string {
	return timeFormatter.format(date);
}

export function formatDate(date: Date): string {
	return dateFormatter.format(date);
}

/** YYYY-MM-DD in local time, the value a date input expects. */
export function dateInputValue(date: Date): string {
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** HH:MM in local time, the value a time input expects. */
export function timeInputValue(date: Date): string {
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDuration(minutes: number): string {
	const rounded = Math.round(minutes);
	const hours = Math.floor(rounded / 60);
	const mins = rounded % 60;
	return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}
