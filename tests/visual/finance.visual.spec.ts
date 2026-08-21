import { expect, test, type Page } from '@playwright/test';

async function disableAnimations(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        transition-duration: 0s !important;
        caret-color: transparent !important;
      }
    `,
  });
}

async function openFinanceTab(page: Page) {
  const sidebar = page.getByRole('navigation').first();
  await sidebar.getByRole('button', { name: /^FINANCEIROS$/i }).click();
}

for (const viewport of [
  { label: 'mobile-390', width: 390, height: 844 },
  { label: 'desktop-1280', width: 1280, height: 900 },
  { label: 'ultrawide-1920', width: 1920, height: 1080 },
] as const) {
  test.describe(viewport.label, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('financial dashboard', async ({ page }) => {
      await page.goto('/');
      await disableAnimations(page);
      await openFinanceTab(page);

      const dashboard = page.getByTestId('financial-dashboard');
      await expect(dashboard).toBeVisible();
      await dashboard.scrollIntoViewIfNeeded();

      await expect(dashboard).toHaveScreenshot(`financial-dashboard-${viewport.label}.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.01,
      });
    });
  });
}
