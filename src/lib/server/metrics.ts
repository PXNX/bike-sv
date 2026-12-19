// In-memory telemetry for the admin dashboard.
//
// Counters live per server instance: on a serverless deployment every instance
// keeps its own snapshot, and everything resets on a cold start. That is fine
// for operational insight (error rates, slow routes, weather cache efficiency)
// and avoids a database write on every request.

export interface RequestRecord {
	at: number;
	method: string;
	route: string;
	status: number;
	ms: number;
}

export interface RouteStats {
	route: string;
	count: number;
	errors: number;
	avgMs: number;
	p50Ms: number;
	p95Ms: number;
	maxMs: number;
}

export interface MetricsSnapshot {
	startedAt: number;
	uptimeMs: number;
	requests: {
		total: number;
		errors: number;
		rateLimited: number;
		perMinute: number;
	};
	weather: {
		cacheHits: number;
		cacheMisses: number;
		hitRate: number;
		upstreamAvgMs: number;
		upstreamFailures: number;
	};
	routes: RouteStats[];
	recentErrors: RequestRecord[];
}

const MAX_ROUTES = 100;
const DURATIONS_PER_ROUTE = 200;
const MAX_RECENT_ERRORS = 20;

interface RouteState {
	count: number;
	errors: number;
	totalMs: number;
	maxMs: number;
	durations: number[];
}

interface MetricsState {
	startedAt: number;
	requests: number;
	errors: number;
	rateLimited: number;
	weatherCacheHits: number;
	weatherCacheMisses: number;
	weatherUpstreamMs: number;
	weatherUpstreamCount: number;
	weatherUpstreamFailures: number;
	routes: Map<string, RouteState>;
	recentErrors: RequestRecord[];
}

function initialState(): MetricsState {
	return {
		startedAt: Date.now(),
		requests: 0,
		errors: 0,
		rateLimited: 0,
		weatherCacheHits: 0,
		weatherCacheMisses: 0,
		weatherUpstreamMs: 0,
		weatherUpstreamCount: 0,
		weatherUpstreamFailures: 0,
		routes: new Map(),
		recentErrors: []
	};
}

let state = initialState();

/** Clears all counters. Only meant for tests. */
export function resetMetrics(): void {
	state = initialState();
}

export function recordRequest(record: Omit<RequestRecord, 'at'>): void {
	const entry: RequestRecord = { ...record, at: Date.now() };

	state.requests++;
	if (entry.status >= 400) {
		state.errors++;
		state.recentErrors.push(entry);
		if (state.recentErrors.length > MAX_RECENT_ERRORS) state.recentErrors.shift();
	}

	let route = state.routes.get(entry.route);
	if (!route) {
		// Keep cardinality bounded: unknown routes are dropped once full.
		if (state.routes.size >= MAX_ROUTES) return;
		route = { count: 0, errors: 0, totalMs: 0, maxMs: 0, durations: [] };
		state.routes.set(entry.route, route);
	}

	route.count++;
	if (entry.status >= 400) route.errors++;
	route.totalMs += entry.ms;
	if (entry.ms > route.maxMs) route.maxMs = entry.ms;
	route.durations.push(entry.ms);
	if (route.durations.length > DURATIONS_PER_ROUTE) route.durations.shift();
}

export function recordRateLimited(): void {
	state.rateLimited++;
}

export function recordWeatherCache(hit: boolean): void {
	if (hit) state.weatherCacheHits++;
	else state.weatherCacheMisses++;
}

export function recordWeatherUpstream(ms: number, ok: boolean): void {
	state.weatherUpstreamMs += ms;
	state.weatherUpstreamCount++;
	if (!ok) state.weatherUpstreamFailures++;
}

function percentile(sorted: number[], fraction: number): number {
	if (sorted.length === 0) return 0;
	const index = Math.min(sorted.length - 1, Math.floor(sorted.length * fraction));
	return sorted[index];
}

export function metricsSnapshot(): MetricsSnapshot {
	const uptimeMs = Math.max(Date.now() - state.startedAt, 1);

	const routes: RouteStats[] = [...state.routes.entries()]
		.map(([route, entry]) => {
			const sorted = entry.durations.toSorted((a, b) => a - b);
			return {
				route,
				count: entry.count,
				errors: entry.errors,
				avgMs: entry.count > 0 ? entry.totalMs / entry.count : 0,
				p50Ms: percentile(sorted, 0.5),
				p95Ms: percentile(sorted, 0.95),
				maxMs: entry.maxMs
			};
		})
		.sort((a, b) => b.count - a.count);

	const weatherRequests = state.weatherCacheHits + state.weatherCacheMisses;

	return {
		startedAt: state.startedAt,
		uptimeMs,
		requests: {
			total: state.requests,
			errors: state.errors,
			rateLimited: state.rateLimited,
			perMinute: state.requests / (uptimeMs / 60_000)
		},
		weather: {
			cacheHits: state.weatherCacheHits,
			cacheMisses: state.weatherCacheMisses,
			hitRate: weatherRequests > 0 ? state.weatherCacheHits / weatherRequests : 0,
			upstreamAvgMs:
				state.weatherUpstreamCount > 0 ? state.weatherUpstreamMs / state.weatherUpstreamCount : 0,
			upstreamFailures: state.weatherUpstreamFailures
		},
		routes,
		recentErrors: state.recentErrors.toReversed()
	};
}
