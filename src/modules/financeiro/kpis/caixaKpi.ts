export function computeFluxoCaixaReal(fluxoEntradasPeriodo: number, fluxoSaidasPeriodo: number) {
  return fluxoEntradasPeriodo - fluxoSaidasPeriodo;
}

export function computeReceitaFaturada(fluxoEntradasPeriodo: number) {
  return fluxoEntradasPeriodo;
}
