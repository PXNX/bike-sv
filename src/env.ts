import { defineEnvVars } from '@sveltejs/kit/env';

// Declares the environment variables the app reads, and their types.
// They are read from `$app/env/private` (server-only).
export const variables = defineEnvVars({
	DATABASE_URL: { static: true },
	GOOGLE_CLIENT_ID: { static: true },
	GOOGLE_CLIENT_SECRET: { static: true },
	GOOGLE_REDIRECT_URI: { static: true },
	APP_URL: { static: true }
});
