// src/lib/utils/gpx.ts
export interface TrackPoint {
	lat: number;
	lon: number;
	ele?: number;
	time?: Date;
}

export interface ParsedGPX {
	points: TrackPoint[];
	totalDistanceKm: number;
	bounds: {
		minLat: number;
		maxLat: number;
		minLon: number;
		maxLon: number;
	};
}

export function parseGPX(gpxString: string): ParsedGPX {
	const parser = new DOMParser();
	const doc = parser.parseFromString(gpxString, 'text/xml');

	const trkpts = doc.querySelectorAll('trkpt');
	const points: TrackPoint[] = [];
	let totalDistanceKm = 0;
	let minLat = Infinity;
	let maxLat = -Infinity;
	let minLon = Infinity;
	let maxLon = -Infinity;

	for (let i = 0; i < trkpts.length; i++) {
		const pt = trkpts[i];
		const lat = parseFloat(pt.getAttribute('lat') || '0');
		const lon = parseFloat(pt.getAttribute('lon') || '0');

		// Read the child elements in one pass instead of running a selector per point.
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

		const point: TrackPoint = { lat, lon, ele, time };
		if (i > 0) {
			totalDistanceKm += haversineDistance(points[i - 1], point);
		}
		points.push(point);

		if (lat < minLat) minLat = lat;
		if (lat > maxLat) maxLat = lat;
		if (lon < minLon) minLon = lon;
		if (lon > maxLon) maxLon = lon;
	}

	return { points, totalDistanceKm, bounds: { minLat, maxLat, minLon, maxLon } };
}

export function haversineDistance(p1: TrackPoint, p2: TrackPoint): number {
	const R = 6371; // Earth radius in km
	const dLat = toRad(p2.lat - p1.lat);
	const dLon = toRad(p2.lon - p1.lon);

	const a =
		Math.sin(dLat / 2) * Math.sin(dLat / 2) +
		Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

	const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
	return R * c;
}

function toRad(deg: number): number {
	return deg * (Math.PI / 180);
}

export function interpolatePointAtDistance(
	points: TrackPoint[],
	targetDistanceKm: number
): TrackPoint | null {
	let accumulated = 0;

	for (let i = 1; i < points.length; i++) {
		const segmentDist = haversineDistance(points[i - 1], points[i]);

		if (accumulated + segmentDist >= targetDistanceKm) {
			const remaining = targetDistanceKm - accumulated;
			const ratio = remaining / segmentDist;

			return {
				lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * ratio,
				lon: points[i - 1].lon + (points[i].lon - points[i - 1].lon) * ratio
			};
		}

		accumulated += segmentDist;
	}

	return points[points.length - 1];
}
