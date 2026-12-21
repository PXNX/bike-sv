import { calculateBounds, cumulativeDistances, type Bounds, type LatLon } from './geo';

export interface TrackPoint extends LatLon {
	ele?: number;
	time?: Date;
}

const METERS_PER_DEGREE = 111_320;
const DEG_TO_RAD = Math.PI / 180;

export interface ElevationSummary {
	hasElevation: boolean;
	min: number;
	max: number;
	gain: number;
	loss: number;
}

export interface ParsedGPX {
	points: TrackPoint[];
	/** Distance from the start for each point, in km. */
	cumulativeKm: number[];
	totalDistanceKm: number;
	bounds: Bounds;
	elevation: ElevationSummary;
}

/**
 * Parse a GPX document in a single pass over its track points.
 * Elevation and time are read from the child elements of each point.
 */
export function parseGPX(gpxString: string): ParsedGPX {
	const doc = new DOMParser().parseFromString(gpxString, 'text/xml');
	const trkpts = doc.querySelectorAll('trkpt');
	const count = trkpts.length;
	const points = new Array<TrackPoint>(count);

	for (let i = 0; i < count; i++) {
		const pt = trkpts[i];
		const latText = pt.getAttribute('lat');
		const lonText = pt.getAttribute('lon');
		const lat = latText ? parseFloat(latText) : 0;
		const lon = lonText ? parseFloat(lonText) : 0;

		let ele: number | undefined;
		let time: Date | undefined;
		for (let child = pt.firstElementChild; child; child = child.nextElementSibling) {
			switch (child.localName) {
				case 'ele':
					if (ele === undefined) {
						const text = child.textContent;
						ele = text ? parseFloat(text) : 0;
					}
					break;
				case 'time':
					if (time === undefined) time = new Date(child.textContent || '');
					break;
			}
		}

		points[i] = { lat, lon, ele, time };
	}

	const cumulativeKm = cumulativeDistances(points);

	return {
		points,
		cumulativeKm,
		totalDistanceKm: cumulativeKm.length > 0 ? cumulativeKm[cumulativeKm.length - 1] : 0,
		bounds: calculateBounds(points),
		elevation: summarizeElevation(points)
	};
}

/** Total ascent/descent and elevation range, ignoring points without elevation. */
export function summarizeElevation(points: TrackPoint[]): ElevationSummary {
	let min = Infinity;
	let max = -Infinity;
	let gain = 0;
	let loss = 0;
	let previous: number | undefined;

	for (const point of points) {
		if (point.ele === undefined || Number.isNaN(point.ele)) continue;

		if (point.ele < min) min = point.ele;
		if (point.ele > max) max = point.ele;

		if (previous !== undefined) {
			const delta = point.ele - previous;
			if (delta > 0) gain += delta;
			else loss -= delta;
		}

		previous = point.ele;
	}

	if (previous === undefined) {
		return { hasElevation: false, min: 0, max: 0, gain: 0, loss: 0 };
	}

	return { hasElevation: true, min, max, gain, loss };
}

/**
 * Reduce a track to the points needed to stay within `toleranceMeters` of the
 * original polyline, using iterative Douglas-Peucker on the lat/lon geometry.
 * The first and last point are always kept, and the returned points are the
 * original objects, so elevation, time and anything else attached stay intact.
 */
export function simplifyTrack(points: TrackPoint[], toleranceMeters = 3): TrackPoint[] {
	if (points.length <= 2) return points.slice();

	const count = points.length;
	// Project the whole track to local metres once. Longitude is scaled by the
	// latitude's cosine and latitude is linear, so segment distances are plain
	// 2D distances and the inner loop only reads arrays.
	const xs = new Float64Array(count);
	const ys = new Float64Array(count);

	for (let i = 0; i < count; i++) {
		const point = points[i];
		xs[i] = point.lon * METERS_PER_DEGREE * Math.cos(point.lat * DEG_TO_RAD);
		ys[i] = point.lat * METERS_PER_DEGREE;
	}

	const keep = new Uint8Array(count);
	keep[0] = 1;
	keep[count - 1] = 1;

	const toleranceSq = toleranceMeters * toleranceMeters;
	// Flat stack of [start, end] index pairs; recursion would risk a stack
	// overflow on long, noisy tracks.
	const stack: number[] = [0, count - 1];

	while (stack.length > 0) {
		const end = stack.pop()!;
		const start = stack.pop()!;
		if (end - start < 2) continue;

		const ax = xs[start];
		const ay = ys[start];
		const dx = xs[end] - ax;
		const dy = ys[end] - ay;
		const lengthSq = dx * dx + dy * dy;

		let maxDistSq = -1;
		let maxIndex = -1;

		for (let i = start + 1; i < end; i++) {
			const px = xs[i] - ax;
			const py = ys[i] - ay;

			let distSq: number;
			if (lengthSq === 0) {
				distSq = px * px + py * py;
			} else {
				let t = (px * dx + py * dy) / lengthSq;
				if (t < 0) t = 0;
				else if (t > 1) t = 1;
				const ex = px - t * dx;
				const ey = py - t * dy;
				distSq = ex * ex + ey * ey;
			}

			if (distSq > maxDistSq) {
				maxDistSq = distSq;
				maxIndex = i;
			}
		}

		if (maxDistSq > toleranceSq) {
			keep[maxIndex] = 1;
			stack.push(start, maxIndex, maxIndex, end);
		}
	}

	const simplified: TrackPoint[] = [];
	for (let i = 0; i < count; i++) {
		if (keep[i]) simplified.push(points[i]);
	}

	return simplified;
}
