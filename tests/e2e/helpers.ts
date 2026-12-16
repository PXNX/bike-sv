import type { Page } from '@playwright/test';

// 1x1 transparent PNG
const TRANSPARENT_PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
	'base64'
);

/**
 * Fulfils third-party requests locally so tests never depend on the network:
 * Open-Meteo gets an empty forecast, map tiles get a transparent image.
 */
export async function mockExternalApis(page: Page) {
	await page.route('https://api.open-meteo.com/**', (route) =>
		route.fulfill({
			json: {
				hourly: {
					time: [],
					temperature_2m: [],
					wind_speed_10m: [],
					wind_direction_10m: [],
					precipitation: [],
					weather_code: []
				},
				daily: { sunrise: [], sunset: [] }
			}
		})
	);

	await page.route('https://*.tile-cyclosm.openstreetmap.fr/**', (route) =>
		route.fulfill({ body: TRANSPARENT_PNG, contentType: 'image/png' })
	);
}

export function cookieBanner(page: Page) {
	return page.getByRole('dialog', { name: 'Cookie consent' });
}

/** Dismisses the cookie banner if it is showing. */
export async function dismissCookieBanner(page: Page, choice: 'Accept' | 'Decline' = 'Accept') {
	const button = cookieBanner(page).getByRole('button', { name: choice });
	if (await button.isVisible().catch(() => false)) {
		await button.click();
	}
}
