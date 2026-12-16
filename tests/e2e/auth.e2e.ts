import { expect, test } from '@playwright/test';

test('/trips sends anonymous visitors to sign in', async ({ page }) => {
	await page.goto('/trips');

	await expect(page).toHaveURL(/\/auth\/login\?next=(%2F|\/)trips/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Bike Trip Weather');
});

test('the Google button keeps the next target', async ({ page }) => {
	await page.goto('/auth/login?next=%2Fabout');

	await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
		'href',
		'/auth/login/google?next=%2Fabout'
	);
});
