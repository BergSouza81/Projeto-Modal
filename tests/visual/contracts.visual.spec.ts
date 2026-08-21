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

async function openContractsTab(page: Page) {
  const sidebar = page.getByRole('navigation').first();
  await sidebar.getByRole('button', { name: /^CONTRATOS$/i }).click();
}

for (const viewport of [
  { label: 'desktop-1280', width: 1280, height: 900 },
  { label: 'desktop-1440', width: 1440, height: 900 },
  { label: 'ultrawide-1920', width: 1920, height: 1080 },
] as const) {
  test.describe(viewport.label, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('contracts dashboard', async ({ page }) => {
      await page.goto('/');
      await disableAnimations(page);
      await openContractsTab(page);

      const dashboard = page.getByTestId('contracts-dashboard');
      await expect(dashboard).toBeVisible();
      await dashboard.scrollIntoViewIfNeeded();

      await expect(dashboard).toHaveScreenshot(`contracts-dashboard-${viewport.label}.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.01,
      });
    });
  });
}
