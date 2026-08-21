export function computeDesvioOrcamentarioPercent(fluxoCaixaRealPeriodo: number, fluxoCaixaProjetadoPeriodo: number) {
  if (Math.abs(fluxoCaixaProjetadoPeriodo) <= 0) {
    return 0;
  }

  return ((fluxoCaixaRealPeriodo - fluxoCaixaProjetadoPeriodo) / Math.abs(fluxoCaixaProjetadoPeriodo)) * 100;
}
