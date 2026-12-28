/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { gpxFileName } from './files';

describe('gpxFileName', () => {
	test('turns a trip name into a download-safe .gpx name', () => {
		expect(gpxFileName('Sunday loop')).toBe('Sunday-loop.gpx');
		expect(gpxFileName('  Ride: über den Berg  ')).toBe('Ride-uber-den-Berg.gpx');
	});

	test('falls back to trip.gpx when nothing usable is left', () => {
		expect(gpxFileName('')).toBe('trip.gpx');
		expect(gpxFileName('"""')).toBe('trip.gpx');
	});

	test('strips characters that could break a header', () => {
		expect(gpxFileName('a"\r\nb')).toBe('ab.gpx');
	});
});
