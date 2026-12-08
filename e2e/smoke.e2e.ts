import { expect, test } from '@playwright/test';
test('paste, analyse, review', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fork cards' })).toBeVisible();
});
