/// <reference types="bun" />
import { beforeEach, describe, expect, test } from 'bun:test';
import {
	metricsSnapshot,
	recordRateLimited,
	recordRequest,
	recordWeatherCache,
	recordWeatherUpstream,
	resetMetrics
} from './metrics';

describe('metrics', () => {
	beforeEach(() => {
		resetMetrics();
	});

	test('starts empty', () => {
		const snapshot = metricsSnapshot();
		expect(snapshot.requests.total).toBe(0);
		expect(snapshot.requests.errors).toBe(0);
		expect(snapshot.requests.rateLimited).toBe(0);
		expect(snapshot.weather.cacheHits).toBe(0);
		expect(snapshot.weather.hitRate).toBe(0);
		expect(snapshot.routes).toEqual([]);
		expect(snapshot.recentErrors).toEqual([]);
	});

	test('aggregates requests per route and counts errors', () => {
		recordRequest({ method: 'GET', route: '/trips', status: 200, ms: 10 });
		recordRequest({ method: 'GET', route: '/trips', status: 200, ms: 30 });
		recordRequest({ method: 'GET', route: '/trips', status: 500, ms: 20 });
		recordRequest({ method: 'POST', route: '/api/weather', status: 400, ms: 5 });

		const snapshot = metricsSnapshot();
		expect(snapshot.requests.total).toBe(4);
		expect(snapshot.requests.errors).toBe(2);

		const trips = snapshot.routes.find((route) => route.route === '/trips');
		expect(trips).toBeDefined();
		expect(trips!.count).toBe(3);
		expect(trips!.errors).toBe(1);
		expect(trips!.avgMs).toBeCloseTo(20);
		expect(trips!.maxMs).toBe(30);
		expect(trips!.p50Ms).toBe(20);
		expect(trips!.p95Ms).toBeGreaterThanOrEqual(20);

		// Routes are ordered by request count.
		expect(snapshot.routes[0].route).toBe('/trips');
	});

	test('recent errors are newest first and bounded', () => {
		for (let i = 0; i < 25; i++) {
			recordRequest({ method: 'GET', route: `/broken/${i}`, status: 500, ms: i });
		}
		recordRequest({ method: 'GET', route: '/ok', status: 200, ms: 1 });

		const snapshot = metricsSnapshot();
		expect(snapshot.recentErrors).toHaveLength(20);
		expect(snapshot.recentErrors[0].route).toBe('/broken/24');
		expect(snapshot.recentErrors[19].route).toBe('/broken/5');
	});

	test('route cardinality stays bounded', () => {
		for (let i = 0; i < 150; i++) {
			recordRequest({ method: 'GET', route: `/route/${i}`, status: 200, ms: 1 });
		}
		expect(metricsSnapshot().routes.length).toBeLessThanOrEqual(100);
	});

	test('counts rate limited requests', () => {
		recordRateLimited();
		recordRateLimited();
		expect(metricsSnapshot().requests.rateLimited).toBe(2);
	});

	test('tracks the weather cache hit rate', () => {
		recordWeatherCache(true);
		recordWeatherCache(true);
		recordWeatherCache(false);

		const snapshot = metricsSnapshot();
		expect(snapshot.weather.cacheHits).toBe(2);
		expect(snapshot.weather.cacheMisses).toBe(1);
		expect(snapshot.weather.hitRate).toBeCloseTo(2 / 3);
	});

	test('averages upstream latency and counts failures', () => {
		recordWeatherUpstream(100, true);
		recordWeatherUpstream(300, false);

		const snapshot = metricsSnapshot();
		expect(snapshot.weather.upstreamAvgMs).toBe(200);
		expect(snapshot.weather.upstreamFailures).toBe(1);
	});

	test('reset clears everything', () => {
		recordRequest({ method: 'GET', route: '/x', status: 500, ms: 1 });
		recordWeatherCache(false);
		resetMetrics();

		const snapshot = metricsSnapshot();
		expect(snapshot.requests.total).toBe(0);
		expect(snapshot.weather.cacheMisses).toBe(0);
		expect(snapshot.routes).toEqual([]);
	});
});
