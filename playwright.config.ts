import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
	testDir: './tests/e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
	use: {
		baseURL,
		trace: 'on-first-retry'
	},
	webServer: process.env.E2E_BASE_URL
		? undefined
		: {
				command: `bun --smol run dev -- --port ${PORT}`,
				url: baseURL,
				reuseExistingServer: !process.env.CI,
				timeout: 120_000,
				// Local placeholder values: the app validates its env on startup, and
				// these flows never reach the database or Google.
				env: {
					DATABASE_URL: 'postgres://localhost:5432/e2e',
					GOOGLE_CLIENT_ID: 'e2e',
					GOOGLE_CLIENT_SECRET: 'e2e',
					GOOGLE_REDIRECT_URI: `${baseURL}/auth/callback/google`,
					APP_URL: baseURL
				}
			},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] }
		},
		{
			name: 'mobile',
			use: { ...devices['Pixel 7'] }
		}
	]
});
