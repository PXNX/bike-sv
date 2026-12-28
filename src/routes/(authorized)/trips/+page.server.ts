// src/routes/(authorized)/trips/+page.server.ts
import { db } from '#lib/server/db';
import { trips, pauses } from '#lib/server/schema';
import { desc, eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { fail, redirect } from '@sveltejs/kit';
import * as v from 'valibot';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// The (authorized) layout redirects, but loads run concurrently, so guard here too.
	const user = locals.user;
	if (!user) throw redirect(302, '/auth/login?next=/trips');

	// Only what the list needs: the GPX payload can be megabytes per trip.
	const userTrips = await db
		.select({
			id: trips.id,
			name: trips.name,
			startTime: trips.startTime,
			isPublic: trips.isPublic,
			createdAt: trips.createdAt
		})
		.from(trips)
		.where(eq(trips.userId, user.id))
		.orderBy(desc(trips.createdAt));

	return {
		trips: userTrips
	};
};

const pauseSchema = v.object({
	lat: v.number(),
	lon: v.number(),
	durationMinutes: v.number(),
	distanceKm: v.number()
});

const startTimeSchema = v.pipe(
	v.string(),
	v.transform((value) => new Date(value)),
	v.check((value) => !Number.isNaN(value.getTime()), 'Invalid start time')
);

const pausesSchema = v.pipe(
	v.string(),
	v.transform((value): unknown => {
		try {
			return JSON.parse(value || '[]');
		} catch {
			return null;
		}
	}),
	v.check((value) => value !== null, 'Invalid pauses'),
	v.array(pauseSchema)
);

const tripNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.minLength(1, 'Enter a trip name'),
	v.maxLength(120, 'Trip name is too long')
);

const saveTripSchema = v.object({
	name: tripNameSchema,
	gpxData: v.pipe(v.string(), v.minLength(1), v.maxLength(5_000_000)),
	startTime: startTimeSchema,
	pauses: pausesSchema,
	isPublic: v.optional(v.string())
});

const updateTripSchema = v.object({
	tripId: v.pipe(v.string(), v.minLength(1)),
	name: tripNameSchema,
	startTime: startTimeSchema,
	// Omitted means "leave the pauses untouched": a form that only edits the
	// name must not be able to erase them.
	pauses: v.optional(pausesSchema),
	isPublic: v.optional(v.string())
});

const tripIdSchema = v.object({
	tripId: v.pipe(v.string(), v.minLength(1))
});

function toPauseRows(tripId: string, pausesList: v.InferOutput<typeof pauseSchema>[]) {
	return pausesList.map((p) => ({
		id: nanoid(),
		tripId,
		lat: p.lat,
		lon: p.lon,
		durationMinutes: p.durationMinutes,
		distanceKm: p.distanceKm
	}));
}

export const actions = {
	saveTrip: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login?next=/trips');
		const formData = await request.formData();
		const parsed = v.safeParse(saveTripSchema, Object.fromEntries(formData));

		if (!parsed.success) {
			return fail(400, { error: parsed.issues[0]?.message ?? 'Invalid trip data' });
		}

		const { name, gpxData, startTime, pauses: pausesList, isPublic } = parsed.output;
		const tripId = nanoid();

		await db.transaction(async (tx) => {
			await tx.insert(trips).values({
				id: tripId,
				userId: user.id,
				name,
				gpxData,
				startTime,
				isPublic: isPublic === 'true' ? 1 : 0
			});

			if (pausesList.length > 0) {
				await tx.insert(pauses).values(toPauseRows(tripId, pausesList));
			}
		});

		throw redirect(303, `/trips/${tripId}`);
	},

	updateTrip: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login?next=/trips');
		const formData = await request.formData();
		const parsed = v.safeParse(updateTripSchema, Object.fromEntries(formData));

		if (!parsed.success) {
			return fail(400, { error: parsed.issues[0]?.message ?? 'Invalid trip data' });
		}

		const { tripId, name, startTime, pauses: pausesList, isPublic } = parsed.output;

		const trip = await db.query.trips.findFirst({ where: eq(trips.id, tripId) });
		if (!trip || trip.userId !== user.id) {
			return fail(403, { error: 'Unauthorized' });
		}

		await db.transaction(async (tx) => {
			const updates: { name: string; startTime: Date; updatedAt: Date; isPublic?: number } = {
				name,
				startTime,
				updatedAt: new Date()
			};
			// Omitted visibility stays untouched, like the pauses.
			if (isPublic !== undefined) updates.isPublic = isPublic === 'true' ? 1 : 0;

			await tx.update(trips).set(updates).where(eq(trips.id, tripId));

			if (pausesList !== undefined) {
				await tx.delete(pauses).where(eq(pauses.tripId, tripId));

				if (pausesList.length > 0) {
					await tx.insert(pauses).values(toPauseRows(tripId, pausesList));
				}
			}
		});

		return { success: true };
	},

	deleteTrip: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login?next=/trips');
		const formData = await request.formData();
		const parsed = v.safeParse(tripIdSchema, Object.fromEntries(formData));

		if (!parsed.success) {
			return fail(400, { error: 'Missing trip id' });
		}

		const trip = await db.query.trips.findFirst({ where: eq(trips.id, parsed.output.tripId) });
		if (!trip || trip.userId !== user.id) {
			return fail(403, { error: 'Unauthorized' });
		}

		await db.delete(trips).where(eq(trips.id, parsed.output.tripId));

		return { success: true };
	},

	duplicateTrip: async ({ request, locals }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login?next=/trips');
		const formData = await request.formData();
		const parsed = v.safeParse(tripIdSchema, Object.fromEntries(formData));

		if (!parsed.success) {
			return fail(400, { error: 'Missing trip id' });
		}

		const trip = await db.query.trips.findFirst({ where: eq(trips.id, parsed.output.tripId) });
		if (!trip || trip.userId !== user.id) {
			return fail(403, { error: 'Unauthorized' });
		}

		const tripPauses = await db.select().from(pauses).where(eq(pauses.tripId, trip.id));
		const copyId = nanoid();
		const copySuffix = ' (copy)';
		const copyName = `${trip.name.slice(0, 120 - copySuffix.length)}${copySuffix}`;

		await db.transaction(async (tx) => {
			await tx.insert(trips).values({
				id: copyId,
				userId: user.id,
				name: copyName,
				gpxData: trip.gpxData,
				startTime: trip.startTime,
				// A copy starts private: sharing is a deliberate choice per trip.
				isPublic: 0
			});

			if (tripPauses.length > 0) {
				await tx.insert(pauses).values(toPauseRows(copyId, tripPauses));
			}
		});

		throw redirect(303, `/trips/${copyId}`);
	}
} satisfies Actions;
