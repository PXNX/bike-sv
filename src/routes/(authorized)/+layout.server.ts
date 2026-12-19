import { redirect, type RequestEvent } from '@sveltejs/kit';

// /trips/[id] checks access itself: a public trip can be opened by anyone with
// the link, while private ones send anonymous visitors to the login page.
function isTripView(pathname: string): boolean {
	return /^\/trips\/[^/]+$/.test(pathname);
}

export const load = async (event: RequestEvent) => {
	const { session, user } = event.locals;
	if ((session === null || user === null) && !isTripView(event.url.pathname)) {
		throw redirect(302, '/auth/login?next=' + event.url.pathname);
	}
};
