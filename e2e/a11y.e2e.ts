import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('no automated accessibility violations across login, workspace, clarify, and verify-lab', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('heading', { name: 'Sign in to BriefReady' }).waitFor();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Sign in as Demo Judge' }).click();
  await expect(page).toHaveURL('/', { timeout: 15_000 });
  await page.getByText('Judge Demo').waitFor({ timeout: 15_000 });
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

  await page.getByRole('link', { name: 'Verifier Lab' }).click();
  await page.getByRole('heading', { name: /Verifier Stress Lab/i }).waitFor();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
