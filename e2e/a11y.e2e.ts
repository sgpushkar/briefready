import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('no automated accessibility violations', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await page.getByRole('heading', { name: 'Review' }).waitFor();
  await page.waitForTimeout(800);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('tab', { name: /Questions/ }).click();
  const [clarifyPage] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Open client form' }).click(),
  ]);
  await clarifyPage.getByRole('heading', { name: 'Confirm a few quick details before kickoff' }).waitFor();
  expect((await new AxeBuilder({ page: clarifyPage }).analyze()).violations).toEqual([]);

  await page.goto('/login');
  await page.getByRole('heading', { name: 'Sign in to BriefReady' }).waitFor();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
