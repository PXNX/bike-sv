/**
 * Restricts a post-login redirect target to same-site paths.
 *
 * Accepts only paths that start with a single `/`, so protocol-relative
 * (`//evil.example`) or absolute (`https://evil.example`) URLs cannot send a
 * freshly signed-in user off-site.
 */
export function safeRedirectTarget(value: string | null | undefined, fallback = '/'): string {
	if (!value) return fallback;
	if (!value.startsWith('/')) return fallback;
	if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
	return value;
}
