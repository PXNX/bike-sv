import { expect, test } from '@playwright/test';
import { mockExternalApis } from './helpers';

const pages = [
	{ path: '/', title: 'Bike Trip Weather Analyzer', heading: 'Bike Trip Weather Analyzer' },
	{ path: '/about', title: 'About | Bike Trip Weather Analyzer', heading: 'About' },
	{
		path: '/privacy-policy',
		title: 'Privacy Policy | Bike Trip Weather Analyzer',
		heading: 'Privacy Policy'
	},
	{
		path: '/auth/login',
		title: 'Sign in | Bike Trip Weather Analyzer',
		heading: 'Bike Trip Weather'
	}
];

for (const entry of pages) {
	test(`${entry.path} renders its heading and title`, async ({ page }) => {
		await mockExternalApis(page);
		await page.goto(entry.path);

		await expect(page).toHaveTitle(entry.title);
		await expect(page.getByRole('heading', { level: 1 })).toContainText(entry.heading);
		await expect(page.getByRole('banner')).toBeVisible();
		await expect(page.getByRole('contentinfo')).toBeVisible();
	});
}

test('unknown routes show the 404 page with a way home', async ({ page }) => {
	await page.goto('/does-not-exist');

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page Not Found');
	await page.getByRole('link', { name: 'Go Home' }).click();
	await expect(page).toHaveURL('/');
});
