import { error, redirect } from '@sveltejs/kit';
import { count, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { metricsSnapshot } from '#lib/server/metrics';
import { pauses, sessions, trips, users } from '#lib/server/schema';
import type { PageServerLoad } from './$types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(302, '/auth/login?next=/admin');
	if (!locals.user.isAdmin) throw error(403, 'Admins only');

	const since = new Date(Date.now() - WEEK_MS);

	const [
		userCount,
		tripCount,
		publicTripCount,
		pauseCount,
		sessionCount,
		tripsPerDay,
		recentTrips
	] = await Promise.all([
		db.select({ value: count() }).from(users),
		db.select({ value: count() }).from(trips),
		db.select({ value: count() }).from(trips).where(eq(trips.isPublic, 1)),
		db.select({ value: count() }).from(pauses),
		db.select({ value: count() }).from(sessions),
		db
			.select({
				day: sql<string>`to_char(date_trunc('day', ${trips.createdAt}), 'YYYY-MM-DD')`,
				value: count()
			})
			.from(trips)
			.where(gte(trips.createdAt, since))
			.groupBy(sql`date_trunc('day', ${trips.createdAt})`)
			.orderBy(sql`date_trunc('day', ${trips.createdAt})`),
		db
			.select({
				id: trips.id,
				name: trips.name,
				createdAt: trips.createdAt,
				isPublic: trips.isPublic
			})
			.from(trips)
			.orderBy(desc(trips.createdAt))
			.limit(5)
	]);

	return {
		metrics: metricsSnapshot(),
		totals: {
			users: userCount[0]?.value ?? 0,
			trips: tripCount[0]?.value ?? 0,
			publicTrips: publicTripCount[0]?.value ?? 0,
			pauses: pauseCount[0]?.value ?? 0,
			sessions: sessionCount[0]?.value ?? 0
		},
		tripsPerDay,
		recentTrips
	};
};
