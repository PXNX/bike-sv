import { expect, test } from '@playwright/test';
import { mockExternalApis } from './helpers';

// The mobile project runs these at Pixel 7 width, where horizontal overflow
// (a too-wide table, unbreakable text, a grid that should stack) is most likely.
const publicPages = ['/', '/about', '/privacy-policy', '/auth/login'];

for (const path of publicPages) {
	test(`${path} does not overflow horizontally`, async ({ page }) => {
		await mockExternalApis(page);
		await page.goto(path);
		await page.waitForLoadState('load');

		const layout = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth
		}));

		expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
	});
}
