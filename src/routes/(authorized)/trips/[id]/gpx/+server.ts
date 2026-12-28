import { db } from '#lib/server/db';
import { trips } from '#lib/server/schema';
import { gpxFileName } from '#lib/utils/files';
import { eq } from 'drizzle-orm';
import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Same access rule as the trip page: the owner, or anyone for a public trip.
export const GET: RequestHandler = async ({ params, locals }) => {
	const trip = await db.query.trips.findFirst({ where: eq(trips.id, params.id) });
	if (!trip) throw error(404, 'Trip not found');

	const canView = trip.isPublic === 1 || (locals.user !== null && trip.userId === locals.user.id);
	if (!canView) {
		if (!locals.user) throw redirect(302, `/auth/login?next=/trips/${params.id}`);
		throw error(403, 'This trip is private');
	}

	return new Response(trip.gpxData, {
		headers: {
			'content-type': 'application/gpx+xml; charset=utf-8',
			'content-disposition': `attachment; filename="${gpxFileName(trip.name)}"`,
			'cache-control': 'private, no-store'
		}
	});
};
