/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { safeRedirectTarget } from './redirect';

describe('safeRedirectTarget', () => {
	test('keeps same-site paths', () => {
		expect(safeRedirectTarget('/')).toBe('/');
		expect(safeRedirectTarget('/trips')).toBe('/trips');
		expect(safeRedirectTarget('/trips?x=1#y')).toBe('/trips?x=1#y');
	});

	test('rejects absolute and protocol-relative URLs', () => {
		expect(safeRedirectTarget('https://evil.example')).toBe('/');
		expect(safeRedirectTarget('//evil.example')).toBe('/');
		expect(safeRedirectTarget('/\\evil.example')).toBe('/');
		expect(safeRedirectTarget('javascript:alert(1)')).toBe('/');
	});

	test('falls back for empty values', () => {
		expect(safeRedirectTarget(null)).toBe('/');
		expect(safeRedirectTarget(undefined)).toBe('/');
		expect(safeRedirectTarget('')).toBe('/');
	});

	test('honours a custom fallback', () => {
		expect(safeRedirectTarget('//evil.example', '/trips')).toBe('/trips');
	});
});
