import { describe, expect, it } from 'vitest';
import { buildFinancialChartConfig, resolveFinanceViewport } from './financialChartConfig';

describe('financialChartConfig', () => {
  it('resolve viewport by width breakpoints', () => {
    expect(resolveFinanceViewport(360)).toBe('mobile');
    expect(resolveFinanceViewport(900)).toBe('tablet');
    expect(resolveFinanceViewport(1400)).toBe('desktop');
  });

  it('returns stable chart behavior for resize', () => {
    const mobile = buildFinancialChartConfig(360);
    const tablet = buildFinancialChartConfig(900);
    const desktop = buildFinancialChartConfig(1400);

    expect(mobile.resizeDebounceMs).toBe(180);
    expect(tablet.resizeDebounceMs).toBe(180);
    expect(desktop.resizeDebounceMs).toBe(180);

    expect(mobile.isAnimationActive).toBe(false);
    expect(tablet.isAnimationActive).toBe(false);
    expect(desktop.isAnimationActive).toBe(false);
  });

  it('keeps mobile layout readable', () => {
    const config = buildFinancialChartConfig(300);

    expect(config.viewport).toBe('mobile');
    expect(config.chartHeight).toBeGreaterThanOrEqual(200);
    expect(config.pieOuterRadius).toBeGreaterThan(config.pieInnerRadius);
  });
});
