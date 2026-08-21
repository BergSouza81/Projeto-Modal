export type ReceitaComparativoMode = 'month' | 'previous-window' | 'none';

export type KpiDateRange = {
  start: Date;
  end: Date;
};

export type ReceitaComparativoResult = {
  percent: number | null;
  context: 'mês anterior' | 'período anterior';
  previousRange: KpiDateRange | null;
};

type ReceitaComparativoParams = {
  selectedRange: KpiDateRange;
  mode: ReceitaComparativoMode;
  currentValue: number;
  resolveValueForRange: (range: KpiDateRange) => number;
  computeSafePercent: (currentValue: number, previousValue: number) => number | null;
};

function shiftDateByMonths(date: Date, months: number) {
  const shifted = new Date(date);
  shifted.setMonth(shifted.getMonth() + months);
  return shifted;
}

function buildPreviousRange(selectedRange: KpiDateRange, mode: ReceitaComparativoMode): KpiDateRange | null {
  if (mode === 'none') {
    return null;
  }

  if (mode === 'previous-window') {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const windowDays = Math.max(1, Math.floor((selectedRange.end.getTime() - selectedRange.start.getTime()) / MS_PER_DAY) + 1);

    const previousEnd = new Date(selectedRange.start);
    previousEnd.setDate(previousEnd.getDate() - 1);
    previousEnd.setHours(23, 59, 59, 999);

    const previousStart = new Date(previousEnd);
    previousStart.setDate(previousStart.getDate() - (windowDays - 1));
    previousStart.setHours(0, 0, 0, 0);

    return {
      start: previousStart,
      end: previousEnd,
    };
  }

  return {
    start: shiftDateByMonths(selectedRange.start, -1),
    end: shiftDateByMonths(selectedRange.end, -1),
  };
}

export function computeReceitaComparativo({
  selectedRange,
  mode,
  currentValue,
  resolveValueForRange,
  computeSafePercent,
}: ReceitaComparativoParams): ReceitaComparativoResult {
  let previousRange = buildPreviousRange(selectedRange, mode);

  if (!previousRange) {
    return {
      percent: null,
      context: 'mês anterior',
      previousRange: null,
    };
  }

  const normalizedCurrent = Number.isFinite(currentValue) ? currentValue : 0;
  let previousValueRaw = resolveValueForRange(previousRange);
  let previousValue = Number.isFinite(previousValueRaw) ? previousValueRaw : 0;

  // Se o período imediatamente anterior vier zerado, retrocede até encontrar base comparável.
  const MAX_LOOKBACK_WINDOWS = 6;
  let lookbackCount = 0;
  while (previousValue <= 0 && lookbackCount < MAX_LOOKBACK_WINDOWS) {
    const nextRange = buildPreviousRange(previousRange, mode);
    if (!nextRange) {
      break;
    }

    previousRange = nextRange;
    previousValueRaw = resolveValueForRange(previousRange);
    previousValue = Number.isFinite(previousValueRaw) ? previousValueRaw : 0;
    lookbackCount += 1;
  }

  const safePercent = computeSafePercent(normalizedCurrent, previousValue);
  const fallbackPercent = previousValue > 0
    ? Math.min(500, Math.max(-500, ((normalizedCurrent - previousValue) / previousValue) * 100))
    : (normalizedCurrent > 0 ? 500 : 0);

  return {
    percent: safePercent ?? fallbackPercent,
    context: mode === 'month' ? 'mês anterior' : 'período anterior',
    previousRange,
  };
}
