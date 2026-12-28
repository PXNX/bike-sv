import { goto } from '$app/navigation';

/**
 * SvelteKit answers a fetched form action with a JSON envelope
 * (`{ type: 'redirect', location }`) instead of an HTTP redirect. Navigate to
 * the target and return true when the response redirects, false otherwise.
 */
export interface ActionResponseBody {
	type?: string;
	location?: string;
	data?: { error?: string };
}

/**
 * SvelteKit answers a fetched form action with a JSON envelope
 * (`{ type: 'redirect', location }`) instead of an HTTP redirect. Navigate to
 * the target and return true when the response redirects, false otherwise.
 * Pass the already-parsed body when the caller read it first - a response
 * body can only be consumed once.
 */
export async function followActionRedirect(
	response: Response,
	parsed?: ActionResponseBody | null
): Promise<boolean> {
	const body =
		parsed !== undefined
			? parsed
			: ((await response.json().catch(() => null)) as ActionResponseBody | null);

	if (body?.type === 'redirect' && typeof body.location === 'string') {
		// The target is chosen by the server at runtime; there is no static route to resolve.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(body.location);
		return true;
	}

	if (response.redirected) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(response.url);
		return true;
	}

	return false;
}
