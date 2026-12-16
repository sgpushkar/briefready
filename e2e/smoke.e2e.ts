import { expect, test, type Page } from '@playwright/test';

async function signInAsDemoJudge(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
  await page.getByRole('button', { name: 'Sign in as Demo Judge' }).click();
  await expect(page).toHaveURL('/', { timeout: 15000 });
  await expect(page.getByText('Judge Demo')).toBeVisible({ timeout: 15000 });
}

test('unauthenticated root redirects to /login; demo login unlocks workspace and saved briefs', async ({
  page,
}) => {
  await signInAsDemoJudge(page);
  await expect(page.getByRole('button', { name: /Saved briefs \(3\)/ })).toBeVisible();

  await page.getByRole('button', { name: /Saved briefs \(3\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Saved Briefs' })).toBeVisible();
  await page.getByRole('button', { name: 'Open workspace' }).nth(1).click();
  await expect(page.getByText('App type').first()).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('paste, analyse, review, and Verifier Stress Lab benchmark', async ({ page }) => {
  await signInAsDemoJudge(page);
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fork cards' })).toBeVisible();
  await expect(page.getByText(/Quote risk/i)).toBeVisible();

  await page.getByRole('link', { name: 'Verifier Lab' }).click();
  await expect(
    page.getByRole('heading', { name: /Verifier Stress Lab/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Run 40-case benchmark' }).click();
  await expect(page.getByText('0 / 40')).toBeVisible();
});

test('multi-domain design pack, file upload, and client /clarify round-trip', async ({
  page,
  context,
}) => {
  await signInAsDemoJudge(page);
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

  // Test .eml document upload into the composer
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
