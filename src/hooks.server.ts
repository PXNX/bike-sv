// src/hooks.server.ts
import { TokenBucket } from '#lib/server/rate-limit';
import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { validateSessionToken } from '#lib/server/auth';
import { recordRateLimited, recordRequest } from '#lib/server/metrics';
//import { paraglideMiddleware } from '#lib/paraglide/server';
import { error } from '@sveltejs/kit';
//import '@valibot/i18n/de/schema';

const bucket = new TokenBucket<string>(100, 1);

// Outermost handle: times every request (including auth and rate limiting) and
// feeds the admin telemetry.
const metricsHandle: Handle = async ({ event, resolve }) => {
	const start = performance.now();
	let status = 500;

	try {
		const response = await resolve(event);
		status = response.status;
		return response;
	} catch (err) {
		status =
			typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
				? err.status
				: 500;
		throw err;
	} finally {
		recordRequest({
			method: event.request.method,
			route: event.route.id ?? event.url.pathname,
			status,
			ms: performance.now() - start
		});
	}
};

const rateLimitHandle: Handle = async ({ event, resolve }) => {
	// Note: Assumes X-Forwarded-For will always be defined.
	const clientIP = event.request.headers.get('X-Forwarded-For');
	if (clientIP === null) {
		return resolve(event);
	}
	let cost: number;
	if (event.request.method === 'GET' || event.request.method === 'OPTIONS') {
		cost = 1;
	} else {
		cost = 3;
	}
	if (!bucket.consume(clientIP, cost)) {
		recordRateLimited();
		throw error(429, 'Too many requests');
	}
	return resolve(event);
};

const authHandle: Handle = async ({ event, resolve }) => {
	const sessionToken = event.cookies.get('session');

	if (!sessionToken) {
		event.locals.user = null;
		event.locals.session = null;
		return resolve(event);
	}

	const result = await validateSessionToken(sessionToken);

	if (!result) {
		event.locals.user = null;
		event.locals.session = null;
		event.cookies.delete('session', { path: '/' });
		return resolve(event);
	}

	event.locals.user = result.user;
	event.locals.session = result.session;

	return resolve(event);
};

export const handleError: HandleServerError = async ({ error, event }) => {
	const errorId = crypto.randomUUID();
	const status =
		typeof error === 'object' &&
		error !== null &&
		'status' in error &&
		typeof error.status === 'number'
			? error.status
			: 500;

	console.error(
		`[${errorId}] ${status} ${event.request.method} ${event.url.pathname}:`,
		error instanceof Error ? error.stack : error
	);

	return {
		message: 'An unexpected error occurred.',
		errorId
	};
};

/*
// creating a handle to use the paraglide middleware
const paraglideHandle: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request: localizedRequest, locale }) => {
		event.request = localizedRequest;
		return resolve(event, {
			transformPageChunk: ({ html }) => {
				return html.replace('%lang%', locale);
			}
		});
	})*/

export const handle = sequence(metricsHandle, rateLimitHandle, authHandle);
