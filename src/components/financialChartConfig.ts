export type FinanceViewport = 'mobile' | 'tablet' | 'desktop';

export type FinancialChartConfig = {
  viewport: FinanceViewport;
  chartHeight: number;
  pieInnerRadius: number;
  pieOuterRadius: number;
  resizeDebounceMs: number;
  isAnimationActive: boolean;
};

export function resolveFinanceViewport(width: number): FinanceViewport {
  if (width < 768) return 'mobile';
  if (width < 1280) return 'tablet';
  return 'desktop';
}

export function buildFinancialChartConfig(width: number): FinancialChartConfig {
  const viewport = resolveFinanceViewport(Math.max(320, width));

  if (viewport === 'mobile') {
    return {
      viewport,
      chartHeight: 220,
      pieInnerRadius: 28,
      pieOuterRadius: 40,
      resizeDebounceMs: 180,
      isAnimationActive: false,
    };
  }

  if (viewport === 'tablet') {
    return {
      viewport,
      chartHeight: 200,
      pieInnerRadius: 32,
      pieOuterRadius: 44,
      resizeDebounceMs: 180,
      isAnimationActive: false,
    };
  }

  return {
    viewport,
    chartHeight: 180,
    pieInnerRadius: 36,
    pieOuterRadius: 48,
    resizeDebounceMs: 180,
    isAnimationActive: false,
  };
}
