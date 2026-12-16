import { expect, test } from '@playwright/test';
import { cookieBanner } from './helpers';

test('accepting the cookie banner dismisses it for good', async ({ page }) => {
	await page.goto('/');

	const banner = cookieBanner(page);
	await expect(banner).toBeVisible();

	await banner.getByRole('button', { name: 'Accept' }).click();
	await expect(banner).toBeHidden();

	await page.reload();
	await expect(banner).toBeHidden();
	expect(await page.evaluate(() => localStorage.getItem('cookie-consent'))).toBe('accepted');
});

test('declining is remembered too', async ({ page }) => {
	await page.goto('/');

	await cookieBanner(page).getByRole('button', { name: 'Decline' }).click();
	await expect(cookieBanner(page)).toBeHidden();

	await page.reload();
	await expect(cookieBanner(page)).toBeHidden();
	expect(await page.evaluate(() => localStorage.getItem('cookie-consent'))).toBe('declined');
});

test('the banner links to the privacy policy', async ({ page }) => {
	await page.goto('/');
	await cookieBanner(page).getByRole('link', { name: 'Privacy policy' }).click();
	await expect(page).toHaveURL(/\/privacy-policy$/);
});
