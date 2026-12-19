import {
	fetchSunTimesFromOpenMeteo,
	fetchWeatherFromOpenMeteo,
	type RouteWeather
} from '#lib/domain/weather';
import { recordWeatherCache, recordWeatherUpstream } from './metrics';

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 200;

interface CacheEntry {
	expires: number;
	value: Promise<RouteWeather>;
}

// Small in-memory cache: weather hardly changes within half an hour, and the
// same route/time is requested again whenever the user edits pauses.
const cache = new Map<string, CacheEntry>();

export function getRouteWeather(
	lat: number,
	lon: number,
	startTime: Date,
	endTime: Date
): Promise<RouteWeather> {
	const key = [
		lat.toFixed(3),
		lon.toFixed(3),
		startTime.toISOString().slice(0, 13),
		endTime.toISOString().slice(0, 13)
	].join(':');

	const hit = cache.get(key);
	if (hit && hit.expires > Date.now()) {
		recordWeatherCache(true);
		return hit.value;
	}
	recordWeatherCache(false);

	const upstreamStart = performance.now();
	const value = Promise.all([
		fetchWeatherFromOpenMeteo(lat, lon, startTime, endTime),
		fetchSunTimesFromOpenMeteo(lat, lon, startTime)
	]).then(
		([weather, sun]) => {
			recordWeatherUpstream(performance.now() - upstreamStart, true);
			return { weather, sun };
		},
		(err) => {
			recordWeatherUpstream(performance.now() - upstreamStart, false);
			throw err;
		}
	);

	// Drop the oldest entry when full (Map keeps insertion order).
	if (cache.size >= MAX_ENTRIES) {
		const oldest = cache.keys().next().value;
		if (oldest !== undefined) cache.delete(oldest);
	}

	cache.set(key, { expires: Date.now() + CACHE_TTL_MS, value });
	value.catch(() => cache.delete(key));

	return value;
}
