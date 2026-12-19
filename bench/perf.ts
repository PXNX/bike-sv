/**
 * Performance A/B harness for the bike trip analyzer.
 *
 * Run the current code and print the results:
 *   bun bench/perf.ts
 *
 * Save them as a baseline:
 *   bun bench/perf.ts --save bench/baseline.json
 *
 * Compare against a saved baseline (shows speedup per case):
 *   bun bench/perf.ts --compare bench/baseline.json
 *
 * Every case is deterministic: same synthetic ride, same weather, same
 * repetitions. Numbers are the median of repeated runs after warmup.
 */
import { cumulativeDistances, calculateBounds } from '../src/lib/domain/geo';
import {
	parseGPX,
	simplifyTrack,
	summarizeElevation,
	type TrackPoint
} from '../src/lib/domain/gpx';
import {
	buildRouteConditions,
	closestWeather,
	type SunTimes,
	type WeatherData
} from '../src/lib/domain/weather';
import { estimateArrivalTime, planTrip, type Pause } from '../src/lib/domain/trip';
import { analyzeTrip, compareDepartures, summarizeWeather } from '../src/lib/domain/analysis';
import { getClothingRecommendations } from '../src/lib/utils/clothing';

// --- Deterministic fixtures -------------------------------------------------

function mulberry32(seed: number): () => number {
	let a = seed;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const POINT_COUNT = 20_000;
const START_TIME = new Date('2026-06-01T08:00:00Z');

function makeTrack(count: number): TrackPoint[] {
	const random = mulberry32(42);
	const points: TrackPoint[] = [];
	let lat = 48.137;
	let lon = 11.575;
	let heading = 0.7;

	for (let i = 0; i < count; i++) {
		heading += (random() - 0.5) * 0.08;
		const step = 0.00045;
		lat += Math.cos(heading) * step;
		lon += Math.sin(heading) * step;
		points.push({
			lat,
			lon,
			ele: 520 + 90 * Math.sin(i / 400) + (random() - 0.5) * 12,
			time: new Date(START_TIME.getTime() + i * 1000)
		});
	}

	return points;
}

const track = makeTrack(POINT_COUNT);
const cumulativeKm = cumulativeDistances(track);
const totalKm = cumulativeKm[cumulativeKm.length - 1];
const endPoint = track[track.length - 1];

function makeWeather(hours: number): WeatherData[] {
	const random = mulberry32(7);
	const entries: WeatherData[] = [];
	for (let i = 0; i < hours; i++) {
		entries.push({
			time: new Date(START_TIME.getTime() + i * 3_600_000),
			temperature: 14 + 6 * Math.sin(i / 8) + random(),
			windSpeed: 5 + 20 * random(),
			windDirection: 360 * random(),
			precipitation: random() < 0.2 ? random() * 3 : 0,
			weatherCode: random() < 0.2 ? 61 : 2
		});
	}
	return entries;
}

const weather = makeWeather(72);
const sun: SunTimes = {
	sunrise: new Date('2026-06-01T03:12:00Z'),
	sunset: new Date('2026-06-01T19:05:00Z')
};
const pauses: Pause[] = [
	{ distanceKm: totalKm * 0.25, durationMinutes: 15, point: track[Math.floor(POINT_COUNT * 0.25)] },
	{ distanceKm: totalKm * 0.5, durationMinutes: 20, point: track[Math.floor(POINT_COUNT * 0.5)] },
	{ distanceKm: totalKm * 0.8, durationMinutes: 10, point: track[Math.floor(POINT_COUNT * 0.8)] }
];

const windowWeather = weather.slice(0, 24);

// GPX XML for the parse case, plus a minimal DOM stub. The stub parses the XML
// once and hands out the same nodes every time, so the measured time is the
// work parseGPX itself does on top of the DOM (point loop, haversine, bounds).
function makeGpxXml(points: TrackPoint[]): string {
	const body = points
		.map(
			(p) =>
				`<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><ele>${p.ele?.toFixed(
					1
				)}</ele><time>${p.time?.toISOString()}</time></trkpt>`
		)
		.join('');
	return `<?xml version="1.0"?><gpx><trk><trkseg>${body}</trkseg></trk></gpx>`;
}

interface StubNode {
	attrs: Record<string, string>;
	children: StubNode[];
	localName: string;
	textContent: string;
	firstElementChild: StubNode | null;
	nextElementSibling: StubNode | null;
	getAttribute(name: string): string | null;
}

interface StubDocument {
	querySelectorAll(selector: string): StubNode[];
}

function makeStubDom(xml: string): StubDocument {
	const trkpts: StubNode[] = [];
	const pointRe = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g;
	const attrRe = /(\w+)="([^"]*)"/g;
	const childRe = /<(ele|time)>([^<]*)<\/\1>/g;

	for (let match = pointRe.exec(xml); match; match = pointRe.exec(xml)) {
		const attrs: Record<string, string> = {};
		for (let attr = attrRe.exec(match[1]); attr; attr = attrRe.exec(match[1])) {
			attrs[attr[1]] = attr[2];
		}

		const children: StubNode[] = [];
		for (let child = childRe.exec(match[2]); child; child = childRe.exec(match[2])) {
			children.push({
				attrs: {},
				children: [],
				localName: child[1],
				textContent: child[2],
				firstElementChild: null,
				nextElementSibling: null,
				getAttribute: () => null
			});
		}
		for (let i = 0; i < children.length; i++) {
			children[i].nextElementSibling = children[i + 1] ?? null;
		}

		trkpts.push({
			attrs,
			children,
			localName: 'trkpt',
			textContent: '',
			firstElementChild: children[0] ?? null,
			nextElementSibling: null,
			getAttribute: (name) => attrs[name] ?? null
		});
	}

	return { querySelectorAll: (selector) => (selector === 'trkpt' ? trkpts : []) };
}

class StubDOMParser {
	#document: StubDocument;
	constructor(document: StubDocument) {
		this.#document = document;
	}
	parseFromString(): StubDocument {
		return this.#document;
	}
}

const gpxXml = makeGpxXml(track);
const stubDocument = makeStubDom(gpxXml);
(globalThis as unknown as { DOMParser: unknown }).DOMParser = function () {
	return new StubDOMParser(stubDocument);
};

// --- Old (A) implementations kept for the A/B comparison ---------------------

/** A: map every track point into a Leaflet coordinate pair. */
function fullRouteCoordinates(points: TrackPoint[]): [number, number][] {
	return points.map((p) => [p.lat, p.lon] as [number, number]);
}

/** A: one SVG path segment per track point. */
function fullElevationPath(points: TrackPoint[], cumulative: number[], min: number, max: number) {
	const WIDTH = 600;
	const HEIGHT = 120;
	const PADDING = 8;
	const total = cumulative[cumulative.length - 1];
	const range = Math.max(max - min, 1);
	let path = '';
	for (let i = 0; i < points.length; i++) {
		const ele = points[i].ele;
		if (ele === undefined || Number.isNaN(ele)) continue;
		const x = PADDING + (cumulative[i] / total) * (WIDTH - PADDING * 2);
		const y = HEIGHT - PADDING - ((ele - min) / range) * (HEIGHT - PADDING * 2);
		path += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
	}
	return path;
}

// --- Harness ----------------------------------------------------------------

interface BenchResult {
	name: string;
	opsPerSec: number;
	medianMs: number;
	p95Ms: number;
	iterations: number;
}

function measure(name: string, fn: () => unknown, minIterations = 3): BenchResult {
	// Warmup and a first timing to pick a sensible iteration count.
	fn();
	const single = (() => {
		const start = performance.now();
		fn();
		return performance.now() - start;
	})();
	const targetMs = 250;
	const iterations = Math.max(
		minIterations,
		Math.min(500, Math.ceil(targetMs / Math.max(single, 0.01)))
	);

	const samples: number[] = [];
	for (let i = 0; i < iterations; i++) {
		const start = performance.now();
		fn();
		samples.push(performance.now() - start);
	}

	samples.sort((a, b) => a - b);
	const medianMs = samples[Math.floor(samples.length / 2)];
	const p95Ms = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))];

	return {
		name,
		opsPerSec: 1000 / medianMs,
		medianMs,
		p95Ms,
		iterations
	};
}

const results: BenchResult[] = [
	measure('geo.cumulativeDistances (20k points)', () => cumulativeDistances(track)),
	measure('geo.calculateBounds (20k points)', () => calculateBounds(track)),
	measure('gpx.summarizeElevation (20k points)', () => summarizeElevation(track)),
	measure('gpx.parseGPX (20k points)', () => parseGPX(gpxXml)),
	measure('weather.closestWeather (72 entries x 6)', () => {
		for (let i = 0; i < 6; i++)
			closestWeather(weather, new Date(START_TIME.getTime() + i * 3_600_000));
	}),
	measure('weather.buildRouteConditions (6 samples)', () =>
		buildRouteConditions({
			points: track,
			cumulativeKm,
			startTime: START_TIME,
			pauses,
			weather,
			averageSpeedKmh: 20
		})
	),
	measure('trip.planTrip (3 pauses)', () => planTrip(totalKm, START_TIME, pauses, 20, endPoint)),
	measure('trip.estimateArrivalTime (3 pauses)', () =>
		estimateArrivalTime(START_TIME, totalKm * 0.5, pauses, 20)
	),
	measure('analysis.summarizeWeather (24 entries)', () => summarizeWeather(windowWeather)),
	measure('analysis.analyzeTrip (20k route, 72 weather)', () =>
		analyzeTrip({
			gpx: {
				points: track,
				cumulativeKm,
				totalDistanceKm: totalKm,
				bounds: calculateBounds(track),
				elevation: summarizeElevation(track)
			},
			startTime: START_TIME,
			pauses,
			averageSpeedKmh: 20,
			weather,
			sun
		})
	),
	measure('analysis.compareDepartures (8 options)', () =>
		compareDepartures({
			gpx: {
				points: track,
				cumulativeKm,
				totalDistanceKm: totalKm,
				bounds: calculateBounds(track),
				elevation: summarizeElevation(track)
			},
			pauses,
			averageSpeedKmh: 20,
			weather,
			sun,
			from: START_TIME
		})
	),
	measure('clothing.getClothingRecommendations (24 entries)', () =>
		getClothingRecommendations(
			windowWeather,
			sun,
			START_TIME,
			new Date(START_TIME.getTime() + 8 * 3_600_000)
		)
	),
	measure('gpx.simplifyTrack (20k points)', () => simplifyTrack(track)),
	measure('map.fullRouteCoordinates (20k points) [A]', () => fullRouteCoordinates(track)),
	measure('map.simplifiedRouteCoordinates (20k points) [B]', () =>
		simplifyTrack(track).map((p) => [p.lat, p.lon] as [number, number])
	),
	measure('elevation.fullElevationPath (20k points) [A]', () =>
		fullElevationPath(track, cumulativeKm, 420, 610)
	)
];

// --- Output -----------------------------------------------------------------

function formatMs(ms: number): string {
	return ms >= 10 ? ms.toFixed(1) : ms >= 1 ? ms.toFixed(2) : ms.toFixed(3);
}

interface SavedBaseline {
	generatedAt: string;
	commit: string;
	results: BenchResult[];
}

const saveIndex = process.argv.indexOf('--save');
const compareIndex = process.argv.indexOf('--compare');

if (saveIndex !== -1) {
	const path = process.argv[saveIndex + 1];
	const commit = process.argv.includes('--no-commit') ? '' : 'HEAD';
	const payload: SavedBaseline = {
		generatedAt: new Date().toISOString(),
		commit,
		results
	};
	await Bun.write(path, JSON.stringify(payload, null, '\t') + '\n');
	console.log(`Saved ${results.length} results to ${path}`);
} else if (compareIndex !== -1) {
	const path = process.argv[compareIndex + 1];
	const baseline = (await Bun.file(path).json()) as SavedBaseline;
	const byName = new Map(baseline.results.map((r) => [r.name, r]));

	console.log(`\nBaseline: ${baseline.generatedAt} (${baseline.commit || 'working tree'})\n`);
	console.log(
		`${'case'.padEnd(52)} ${'before'.padStart(9)} ${'after'.padStart(9)} ${'speedup'.padStart(8)}`
	);
	for (const result of results) {
		const before = byName.get(result.name);
		const beforeText = before ? `${formatMs(before.medianMs)}ms` : 'new';
		const speedup = before ? before.medianMs / result.medianMs : 0;
		const speedupText = before ? `${speedup.toFixed(2)}x` : '-';
		console.log(
			`${result.name.padEnd(52)} ${beforeText.padStart(9)} ${`${formatMs(result.medianMs)}ms`.padStart(9)} ${speedupText.padStart(8)}`
		);
	}
} else {
	console.log(
		`\n${'case'.padEnd(52)} ${'median'.padStart(9)} ${'p95'.padStart(9)} ${'ops/s'.padStart(10)}`
	);
	for (const result of results) {
		console.log(
			`${result.name.padEnd(52)} ${`${formatMs(result.medianMs)}ms`.padStart(9)} ${`${formatMs(result.p95Ms)}ms`.padStart(9)} ${result.opsPerSec.toFixed(1).padStart(10)}`
		);
	}
	console.log();
}
