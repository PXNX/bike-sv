import { json } from '@sveltejs/kit';
import * as v from 'valibot';
import { getRouteWeather } from '#lib/server/weather';
import type { RequestHandler } from './$types';

const dateParam = v.pipe(
	v.string(),
	v.transform((value) => new Date(value)),
	v.check((value) => !Number.isNaN(value.getTime()), 'Invalid date')
);

const querySchema = v.object({
	lat: v.pipe(v.string(), v.transform(Number), v.number(), v.minValue(-90), v.maxValue(90)),
	lon: v.pipe(v.string(), v.transform(Number), v.number(), v.minValue(-180), v.maxValue(180)),
	start: dateParam,
	end: dateParam
});

const MAX_RANGE_MS = 14 * 24 * 60 * 60 * 1000;

export const GET: RequestHandler = async ({ url }) => {
	const parsed = v.safeParse(querySchema, Object.fromEntries(url.searchParams));

	if (!parsed.success) {
		return json({ error: 'Expected numeric lat/lon and ISO start/end dates' }, { status: 400 });
	}

	const { lat, lon, start, end } = parsed.output;
	if (end < start || end.getTime() - start.getTime() > MAX_RANGE_MS) {
		return json({ error: 'Invalid time range' }, { status: 400 });
	}

	try {
		const result = await getRouteWeather(lat, lon, start, end);
		return json(result, { headers: { 'cache-control': 'private, max-age=600' } });
	} catch (err) {
		console.error('Weather proxy failed:', err);
		return json({ error: 'Weather service unavailable' }, { status: 502 });
	}
};
