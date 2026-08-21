import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  TOP_CARDS_VIEWPORTS,
  buildTopCardsSnapshotName,
  type TopCardsTab,
} from '../../src/testing/topCardsVisualConfig';

async function clickSidebarTab(page: Page, sidebarLabelRegex: RegExp) {
  const sidebar = page.getByRole('navigation').first();
  await sidebar.getByRole('button', { name: sidebarLabelRegex }).click();
}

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

export function registerTopCardsVisualSuite(suiteTitle: string, tabs: readonly TopCardsTab[]) {
  test.describe(suiteTitle, () => {
    for (const viewport of TOP_CARDS_VIEWPORTS) {
      test.describe(viewport.label, () => {
        test.use({ viewport: { width: viewport.width, height: viewport.height } });

        for (const tab of tabs) {
          test(`${tab.id} top cards`, async ({ page }) => {
            await page.goto('/');
            await disableAnimations(page);
            await clickSidebarTab(page, tab.sidebarLabelRegex);

            const topCards = page.getByTestId(tab.testId);
            await expect(topCards).toBeVisible();
            await topCards.scrollIntoViewIfNeeded();

            await expect(topCards).toHaveScreenshot(buildTopCardsSnapshotName(tab.snapshotKey, viewport.label), {
              animations: 'disabled',
              maxDiffPixelRatio: 0.01,
            });
          });
        }
      });
    }
  });
}
