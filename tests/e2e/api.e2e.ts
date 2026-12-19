import { expect, test } from '@playwright/test';

test('the weather proxy rejects missing parameters', async ({ request }) => {
	const response = await request.get('/api/weather');

	expect(response.status()).toBe(400);
	expect(await response.json()).toEqual({ error: expect.any(String) });
});

test('the weather proxy rejects out-of-range coordinates', async ({ request }) => {
	const response = await request.get(
		'/api/weather?lat=91&lon=0&start=2026-06-01T00:00:00Z&end=2026-06-01T06:00:00Z'
	);

	expect(response.status()).toBe(400);
});

test('the weather proxy rejects an inverted time range', async ({ request }) => {
	const response = await request.get(
		'/api/weather?lat=48.1&lon=11.5&start=2026-06-02T00:00:00Z&end=2026-06-01T00:00:00Z'
	);

	expect(response.status()).toBe(400);
});

test('the weather proxy rejects non-numeric coordinates', async ({ request }) => {
	const response = await request.get(
		'/api/weather?lat=abc&lon=11.5&start=2026-06-01T00:00:00Z&end=2026-06-01T06:00:00Z'
	);

	expect(response.status()).toBe(400);
});

test('the weather proxy rejects malformed dates', async ({ request }) => {
	const response = await request.get(
		'/api/weather?lat=48.1&lon=11.5&start=not-a-date&end=2026-06-01T06:00:00Z'
	);

	expect(response.status()).toBe(400);
});

test('the weather proxy rejects ranges longer than 14 days', async ({ request }) => {
	const response = await request.get(
		'/api/weather?lat=48.1&lon=11.5&start=2026-06-01T00:00:00Z&end=2026-06-20T00:00:00Z'
	);

	expect(response.status()).toBe(400);
	expect(await response.json()).toEqual({ error: 'Invalid time range' });
});

test('unknown pages answer with a 404 status', async ({ request }) => {
	const response = await request.get('/does-not-exist');
	expect(response.status()).toBe(404);
});
