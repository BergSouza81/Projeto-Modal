export function computeMargens(receitaBase: number, custoRealBase: number, custoPrevistoBase: number) {
  if (receitaBase === 0) {
    return {
      margemReal: 0,
      margemPrevista: 0,
    };
  }

  return {
    margemReal: ((receitaBase - custoRealBase) / receitaBase) * 100,
    margemPrevista: ((receitaBase - custoPrevistoBase) / receitaBase) * 100,
  };
}
