import { describe, it, expect } from 'vitest';
import { buildFinanceiroMensal, buildFluxoCaixaDetalhado, buildIndicadoresFinanceiros } from './financeiroService';

describe('Financeiro Service', () => {
  const fakeSnapshot = {
    compras: { items: [] },
    financeiro: {
      periodoFiltro: { startDate: '2026-01-01', endDate: '2026-12-31' },
      datasets: {
        extratoContas: { items: [] },
        contasPagarParcelas: { items: [] },
        receitas: { items: [] }
      }
    }
  } as any;

  it('buildFinanceiroMensal should handle empty data without throwing errors', () => {
    const result = buildFinanceiroMensal(fakeSnapshot);
    expect(Array.isArray(result)).toBe(true);
    // Should create rows for each month in the range
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].compras).toBe(0);
    expect(result[0].pedidos).toBe(0);
    expect(result[0].projetado).toBe(0);
  });

  it('buildFluxoCaixaDetalhado should calculate saldoReal correctly for empty data', () => {
    const result = buildFluxoCaixaDetalhado(fakeSnapshot);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].entradas).toBe(0);
    expect(result[0].saidas).toBe(0);
    expect(result[0].saldoReal).toBe(0);
  });

  it('buildIndicadoresFinanceiros should extract core indicators even if 0', () => {
    const indicators = buildIndicadoresFinanceiros(fakeSnapshot);
    expect(Array.isArray(indicators)).toBe(true);
    const contas = indicators.find(i => i.name === 'Contas correntes integradas');
    expect(contas).toBeDefined();
    expect(contas?.value).toBe(0);

    const margem = indicators.find(i => i.name === 'Margem operacional real (%)');
    expect(margem).toBeDefined();
    expect(margem?.value).toBe(0);
  });
});
