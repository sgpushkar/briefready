import { expect, test } from '@playwright/test';

test('paste, analyse, review', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fork cards' })).toBeVisible();
});

test('multi-domain design pack, file upload, and client /clarify round-trip', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Design brief' }).click();
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByText('Design scope').first()).toBeVisible();

  await page.getByRole('tab', { name: /Questions/ }).click();
  const [clarifyPage] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Open client form' }).click(),
  ]);
  await clarifyPage.waitForLoadState('domcontentloaded');
  await expect(
    clarifyPage.getByRole('heading', { name: 'Confirm a few quick details before kickoff' }),
  ).toBeVisible();

  await clarifyPage.getByLabel(/Colour and typography direction/i).first().check();
  const firstQuestionInput = clarifyPage.locator('input[type="text"]').first();
  await firstQuestionInput.fill('$2500 fixed budget');
  await clarifyPage.getByRole('button', { name: 'Generate verified response' }).click();
  await expect(clarifyPage.getByRole('heading', { name: 'Verified reply ready' })).toBeVisible();

  await clarifyPage.getByRole('link', { name: /Open & merge in BriefReady/i }).click();
  await expect(clarifyPage.getByText('Verified clarification packet')).toBeVisible();
  await clarifyPage.getByRole('button', { name: 'Approve', exact: true }).first().click();
  await expect(clarifyPage.getByText('Selected: Colour and typography direction')).toBeVisible();

  await clarifyPage.getByRole('tab', { name: /^Brief$/ }).click();
  const [download] = await Promise.all([
    clarifyPage.waitForEvent('download'),
    clarifyPage.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('briefready-design-brief.pdf');

  // Also test .eml document upload into the composer
  const fileInput = page.locator('input[type="file"][accept*=".pdf"]');
  await fileInput.setInputFiles({
    name: 'client-request.eml',
    mimeType: 'message/rfc822',
    buffer: Buffer.from(
      'Subject: Cafe website\n\nWe need a 5-page website with contact form within 3 weeks.',
    ),
  });
  await expect(page.getByText(/Loaded client-request\.eml/i)).toBeVisible();
});

test('demo login, pre-seeded judge briefs, and sign out', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to BriefReady' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign in as Demo Judge' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByText('Judge Demo')).toBeVisible();
  await page.getByRole('button', { name: /Saved briefs \(3\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Saved Briefs' })).toBeVisible();
  await page.getByRole('button', { name: 'Open workspace' }).nth(1).click();
  await expect(page.getByText('App type').first()).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
});
