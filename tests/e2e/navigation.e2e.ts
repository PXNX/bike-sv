import { expect, test } from '@playwright/test';
import { mockExternalApis } from './helpers';

test('header navigation moves between pages and marks the active link', async ({ page }) => {
	await mockExternalApis(page);
	await page.goto('/');

	const nav = page.getByRole('navigation', { name: 'Main navigation' });

	// /trips needs a session, so anonymous visitors end up on the login page.
	await nav.getByRole('link', { name: 'Plan a trip' }).click();
	await expect(page).toHaveURL(/\/auth\/login\?next=(%2F|\/)trips/);

	await nav.getByRole('link', { name: 'About' }).click();
	await expect(page).toHaveURL(/\/about$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('About');
	await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');

	await nav.getByRole('link', { name: 'Home' }).click();
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bike Trip Weather Analyzer');
});

test('the footer links to the privacy policy', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy policy' }).click();

	await expect(page).toHaveURL(/\/privacy-policy$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy');
});

test('anonymous visitors do not see the admin link', async ({ page }) => {
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Main navigation' });

	await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('/admin sends anonymous visitors to sign in', async ({ page }) => {
	await page.goto('/admin');

	await expect(page).toHaveURL(/\/auth\/login\?next=(%2F|\/)admin/);
});
