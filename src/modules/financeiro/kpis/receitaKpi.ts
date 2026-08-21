export function selectReceitaOperacional(receitaOperacionalAtual: number, reciboLegadoAtual: number) {
  return receitaOperacionalAtual > 0 ? receitaOperacionalAtual : reciboLegadoAtual;
}

export function selectReceitaBaseMesAnterior(receitaOperacionalMesAnterior: number, reciboLegadoMesAnterior: number) {
  return receitaOperacionalMesAnterior > 0 ? receitaOperacionalMesAnterior : reciboLegadoMesAnterior;
}

export function computeSafeMoMPercent(currentValue: number, previousValue: number) {
  if (previousValue <= 0) {
    return null;
  }

  const MIN_COMPARABLE_BASE = 100000;
  if (Math.abs(previousValue) < MIN_COMPARABLE_BASE) {
    return null;
  }

  const rawPercent = ((currentValue - previousValue) / previousValue) * 100;
  return Math.min(500, Math.max(-500, rawPercent));
}
