import { redirect } from '@sveltejs/kit';
import { safeRedirectTarget } from '#lib/server/redirect';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	// A signed-in user has no business on the login page.
	if (locals.user) throw redirect(302, safeRedirectTarget(url.searchParams.get('next')));
};
