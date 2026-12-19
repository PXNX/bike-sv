// Pure geographic helpers shared by the GPX, trip and weather domain code.

export interface LatLon {
	lat: number;
	lon: number;
}

export interface Bounds {
	minLat: number;
	maxLat: number;
	minLon: number;
	maxLon: number;
}

const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Great-circle distance in kilometres. */
export function haversineDistance(a: LatLon, b: LatLon): number {
	const dLat = (b.lat - a.lat) * DEG_TO_RAD;
	const dLon = (b.lon - a.lon) * DEG_TO_RAD;

	const sinLat = Math.sin(dLat / 2);
	const sinLon = Math.sin(dLon / 2);
	const h =
		sinLat * sinLat + Math.cos(a.lat * DEG_TO_RAD) * Math.cos(b.lat * DEG_TO_RAD) * sinLon * sinLon;

	return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from `a` to `b`, in degrees clockwise from north (0-360). */
export function bearing(a: LatLon, b: LatLon): number {
	const lat1 = a.lat * DEG_TO_RAD;
	const lat2 = b.lat * DEG_TO_RAD;
	const dLon = (b.lon - a.lon) * DEG_TO_RAD;

	const y = Math.sin(dLon) * Math.cos(lat2);
	const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

	return (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
}

/**
 * Distance in km from the first point for each point, as a prefix sum.
 * The haversine math is inlined so each point's latitude cosine is computed
 * once and reused for both of its segments.
 */
export function cumulativeDistances(points: LatLon[]): number[] {
	const cumulative = new Array<number>(points.length);
	if (points.length === 0) return cumulative;

	let total = 0;
	let previous = points[0];
	let previousCosLat = Math.cos(previous.lat * DEG_TO_RAD);
	cumulative[0] = 0;

	for (let i = 1; i < points.length; i++) {
		const point = points[i];
		const cosLat = Math.cos(point.lat * DEG_TO_RAD);

		const sinLat = Math.sin(((point.lat - previous.lat) * DEG_TO_RAD) / 2);
		const sinLon = Math.sin(((point.lon - previous.lon) * DEG_TO_RAD) / 2);
		const h = sinLat * sinLat + previousCosLat * cosLat * sinLon * sinLon;

		total += 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
		cumulative[i] = total;

		previous = point;
		previousCosLat = cosLat;
	}

	return cumulative;
}

export function calculateBounds(points: LatLon[]): Bounds {
	let minLat = Infinity;
	let maxLat = -Infinity;
	let minLon = Infinity;
	let maxLon = -Infinity;

	for (const p of points) {
		if (p.lat < minLat) minLat = p.lat;
		if (p.lat > maxLat) maxLat = p.lat;
		if (p.lon < minLon) minLon = p.lon;
		if (p.lon > maxLon) maxLon = p.lon;
	}

	return { minLat, maxLat, minLon, maxLon };
}

/**
 * Point at `targetKm` along a track, interpolated between the surrounding points.
 * `cumulative` must come from `cumulativeDistances(points)`. Uses binary search,
 * so it stays cheap on long tracks.
 */
export function pointAtDistance(
	points: LatLon[],
	cumulative: number[],
	targetKm: number
): LatLon | null {
	if (points.length === 0) return null;
	if (targetKm <= 0) return { lat: points[0].lat, lon: points[0].lon };

	const last = cumulative[cumulative.length - 1];
	if (targetKm >= last) {
		const p = points[points.length - 1];
		return { lat: p.lat, lon: p.lon };
	}

	let lo = 1;
	let hi = cumulative.length - 1;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (cumulative[mid] < targetKm) lo = mid + 1;
		else hi = mid;
	}

	const segmentStart = cumulative[lo - 1];
	const segmentLength = cumulative[lo] - segmentStart;
	const t = segmentLength === 0 ? 0 : (targetKm - segmentStart) / segmentLength;

	const a = points[lo - 1];
	const b = points[lo];
	return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
}
