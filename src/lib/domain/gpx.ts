import { calculateBounds, cumulativeDistances, type Bounds, type LatLon } from './geo';

export interface TrackPoint extends LatLon {
	ele?: number;
	time?: Date;
}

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
	const points: TrackPoint[] = [];

	for (let i = 0; i < trkpts.length; i++) {
		const pt = trkpts[i];
		const lat = parseFloat(pt.getAttribute('lat') || '0');
		const lon = parseFloat(pt.getAttribute('lon') || '0');

		let ele: number | undefined;
		let time: Date | undefined;
		for (let child = pt.firstElementChild; child; child = child.nextElementSibling) {
			switch (child.localName) {
				case 'ele':
					if (ele === undefined) ele = parseFloat(child.textContent || '0');
					break;
				case 'time':
					if (time === undefined) time = new Date(child.textContent || '');
					break;
			}
		}

		points.push({ lat, lon, ele, time });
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
