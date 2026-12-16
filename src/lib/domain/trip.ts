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

/**
 * Build the timeline of a ride: travel between pauses at a constant average
 * speed, plus the pause time. Pauses are sorted and clamped to the route.
 */
export function planTrip(
	totalDistanceKm: number,
	startTime: Date,
	pauses: Pause[],
	averageSpeedKmh = DEFAULT_AVERAGE_SPEED_KMH,
	endPoint: LatLon = { lat: 0, lon: 0 }
): TripPlan {
	const sortedPauses = pauses.toSorted((a, b) => a.distanceKm - b.distanceKm);
	const segments: TripSegment[] = [];

	let currentTime = new Date(startTime);
	let lastDistance = 0;
	let movingMinutes = 0;
	let pausedMinutes = 0;

	for (const pause of sortedPauses) {
		const distanceKm = Math.min(Math.max(pause.distanceKm, lastDistance), totalDistanceKm);
		const travelMinutes = ((distanceKm - lastDistance) / averageSpeedKmh) * 60;
		const endTime = new Date(currentTime.getTime() + travelMinutes * 60_000);

		segments.push({
			distanceKm,
			startTime: new Date(currentTime),
			endTime,
			point: pause.point
		});

		movingMinutes += travelMinutes;
		pausedMinutes += pause.durationMinutes;
		currentTime = new Date(endTime.getTime() + pause.durationMinutes * 60_000);
		lastDistance = distanceKm;
	}

	const remainingMinutes = ((totalDistanceKm - lastDistance) / averageSpeedKmh) * 60;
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
	averageSpeedKmh = DEFAULT_AVERAGE_SPEED_KMH
): Date {
	const pausedMinutes = pauses
		.filter((pause) => pause.distanceKm <= distanceKm)
		.reduce((sum, pause) => sum + pause.durationMinutes, 0);

	return new Date(
		startTime.getTime() + (distanceKm / averageSpeedKmh) * 3_600_000 + pausedMinutes * 60_000
	);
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

export function formatDuration(minutes: number): string {
	const rounded = Math.round(minutes);
	const hours = Math.floor(rounded / 60);
	const mins = rounded % 60;
	return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}
