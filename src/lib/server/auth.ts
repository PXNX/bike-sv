// src/lib/server/auth.ts
import { Google } from 'arctic';
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from '@oslojs/encoding';
import { sha256 } from '@oslojs/crypto/sha2';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } from '$app/env/private';
import { db } from './db';
import { eq } from 'drizzle-orm';
import { sessions, users } from './schema';

export const google = new Google(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);

const encoder = new TextEncoder();

export function generateSessionToken(): string {
	const bytes = new Uint8Array(20);
	crypto.getRandomValues(bytes);
	return encodeBase32LowerCaseNoPadding(bytes);
}

export async function createSession(token: string, userId: string) {
	const sessionId = encodeHexLowerCase(sha256(encoder.encode(token)));
	const session = {
		id: sessionId,
		userId,
		expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30) // 30 days
	};
	await db.insert(sessions).values(session);
	return session;
}

type SessionRow = typeof sessions.$inferSelect;
type UserRow = typeof users.$inferSelect;
interface CachedSession {
	expires: number;
	value: { session: SessionRow; user: UserRow };
}

// Session validation runs on every request and otherwise costs a database
// round trip each time. Cache the result briefly per server instance, never
// past the session's own expiry, and drop it on logout.
const SESSION_CACHE_TTL_MS = 60_000;
const SESSION_CACHE_MAX = 500;
const sessionCache = new Map<string, CachedSession>();

export async function validateSessionToken(token: string) {
	const sessionId = encodeHexLowerCase(sha256(encoder.encode(token)));
	const now = Date.now();

	const cached = sessionCache.get(sessionId);
	if (cached && cached.expires > now) return cached.value;
	if (cached) sessionCache.delete(sessionId);

	const result = await db
		.select({ user: users, session: sessions })
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, sessionId));

	if (result.length === 0) return null;

	const { user, session } = result[0];

	if (now >= session.expiresAt.getTime()) {
		await db.delete(sessions).where(eq(sessions.id, session.id));
		return null;
	}

	const value = { session, user };
	// Drop the oldest entry when full (Map keeps insertion order).
	if (sessionCache.size >= SESSION_CACHE_MAX) {
		const oldest = sessionCache.keys().next().value;
		if (oldest !== undefined) sessionCache.delete(oldest);
	}
	sessionCache.set(sessionId, {
		expires: Math.min(now + SESSION_CACHE_TTL_MS, session.expiresAt.getTime()),
		value
	});

	return value;
}

export async function invalidateSession(sessionId: string) {
	sessionCache.delete(sessionId);
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}
