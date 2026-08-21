import { describe, expect, it } from 'vitest';
import { buildFinancialChartConfig } from './financialChartConfig';

describe('financialChartConfig critical viewport snapshots', () => {
  it('matches snapshots for critical widths', () => {
    const snapshot = {
      mobile375: buildFinancialChartConfig(375),
      tablet768: buildFinancialChartConfig(768),
      tablet1279: buildFinancialChartConfig(1279),
      desktop1280: buildFinancialChartConfig(1280),
      desktop1920: buildFinancialChartConfig(1920),
      ultrawide2560: buildFinancialChartConfig(2560),
    };

    expect(snapshot).toMatchInlineSnapshot(`
      {
        "desktop1280": {
          "chartHeight": 180,
          "isAnimationActive": false,
          "pieInnerRadius": 36,
          "pieOuterRadius": 48,
          "resizeDebounceMs": 180,
          "viewport": "desktop",
        },
        "desktop1920": {
          "chartHeight": 180,
          "isAnimationActive": false,
          "pieInnerRadius": 36,
          "pieOuterRadius": 48,
          "resizeDebounceMs": 180,
          "viewport": "desktop",
        },
        "mobile375": {
          "chartHeight": 220,
          "isAnimationActive": false,
          "pieInnerRadius": 28,
          "pieOuterRadius": 40,
          "resizeDebounceMs": 180,
          "viewport": "mobile",
        },
        "tablet1279": {
          "chartHeight": 200,
          "isAnimationActive": false,
          "pieInnerRadius": 32,
          "pieOuterRadius": 44,
          "resizeDebounceMs": 180,
          "viewport": "tablet",
        },
        "tablet768": {
          "chartHeight": 200,
          "isAnimationActive": false,
          "pieInnerRadius": 32,
          "pieOuterRadius": 44,
          "resizeDebounceMs": 180,
          "viewport": "tablet",
        },
        "ultrawide2560": {
          "chartHeight": 180,
          "isAnimationActive": false,
          "pieInnerRadius": 36,
          "pieOuterRadius": 48,
          "resizeDebounceMs": 180,
          "viewport": "desktop",
        },
      }
    `);
  });
});
