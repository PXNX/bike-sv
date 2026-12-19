/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { TokenBucket } from './rate-limit';

describe('TokenBucket', () => {
	test('consumes tokens and rejects when exhausted', () => {
		const bucket = new TokenBucket<string>(3, 3600);

		expect(bucket.consume('client', 1)).toBe(true);
		expect(bucket.consume('client', 1)).toBe(true);
		expect(bucket.consume('client', 1)).toBe(true);
		expect(bucket.consume('client', 1)).toBe(false);
	});

	test('check reports availability without consuming', () => {
		const bucket = new TokenBucket<string>(1, 3600);

		expect(bucket.check('client', 1)).toBe(true);
		expect(bucket.check('client', 1)).toBe(true);
		expect(bucket.consume('client', 1)).toBe(true);
		expect(bucket.check('client', 1)).toBe(false);
	});

	test('keeps separate buckets per key', () => {
		const bucket = new TokenBucket<string>(1, 3600);

		expect(bucket.consume('a', 1)).toBe(true);
		expect(bucket.consume('a', 1)).toBe(false);
		expect(bucket.consume('b', 1)).toBe(true);
	});

	test('refills over time up to the maximum', async () => {
		// One token per millisecond, so a few ms of sleep is enough.
		const bucket = new TokenBucket<string>(2, 0.001);

		expect(bucket.consume('client', 2)).toBe(true);
		expect(bucket.consume('client', 1)).toBe(false);

		await Bun.sleep(5);
		expect(bucket.consume('client', 1)).toBe(true);

		await Bun.sleep(5);
		// Refill is capped at the maximum, never above it.
		expect(bucket.check('client', 3)).toBe(false);
		expect(bucket.check('client', 2)).toBe(true);
	});
});
