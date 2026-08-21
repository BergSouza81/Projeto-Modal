import { describe, expect, it } from 'vitest';
import {
  aggregateOperationalCashFlow,
  aggregateProjectedReceipts,
  sumPlannedPaymentsInRange,
  computeReceitaComparativo,
  computeDesvioOrcamentarioPercent,
  computeFluxoCaixaProjetado,
  computeFluxoCaixaReal,
  computeMargens,
  computeReceitaFaturada,
  computeSafeMoMPercent,
  isOperationalStatement,
  isProjectedOperationalMovement,
  selectReceitaBaseMesAnterior,
  selectReceitaOperacional,
} from '../modules/financeiro/kpis';

describe('finance/kpis por domínio', () => {
  it('deve calcular domínio de receita com fallback e variação segura', () => {
    expect(selectReceitaOperacional(1_000_000, 800_000)).toBe(1_000_000);
    expect(selectReceitaOperacional(0, 800_000)).toBe(800_000);
    expect(selectReceitaBaseMesAnterior(0, 500_000)).toBe(500_000);
    expect(computeSafeMoMPercent(1_500_000, 1_000_000)).toBe(50);
    expect(computeSafeMoMPercent(1_500_000, 50_000)).toBeNull();
  });

  it('deve calcular domínio de caixa, fluxo, margem e desvio', () => {
    const fluxoReal = computeFluxoCaixaReal(2_000_000, 1_200_000);
    const receitaFaturada = computeReceitaFaturada(2_000_000);
    const fluxoProjetado = computeFluxoCaixaProjetado(2_500_000, 1_000_000);
    const margens = computeMargens(2_000_000, 1_200_000, 1_000_000);
    const desvio = computeDesvioOrcamentarioPercent(fluxoReal, fluxoProjetado);

    expect(fluxoReal).toBe(800_000);
    expect(receitaFaturada).toBe(2_000_000);
    expect(fluxoProjetado).toBe(1_500_000);
    expect(margens.margemReal).toBe(40);
    expect(margens.margemPrevista).toBe(50);
    expect(desvio).toBeCloseTo(-46.666, 2);
  });

  it('deve calcular comparativo de mês anterior', () => {
    const result = computeReceitaComparativo({
      selectedRange: {
        start: new Date('2026-07-01T00:00:00.000Z'),
        end: new Date('2026-07-31T23:59:59.999Z'),
      },
      mode: 'month',
      currentValue: 1_500_000,
      resolveValueForRange: () => 1_000_000,
      computeSafePercent: computeSafeMoMPercent,
    });

    expect(result.context).toBe('mês anterior');
    expect(result.percent).toBe(50);
  });

  it('deve calcular comparativo por janela anterior para últimos 30 dias e trimestre', () => {
    const valuesByRange = new Map<string, number>([
      ['2026-05-17|2026-06-15', 1_000_000],
      ['2026-06-16|2026-07-15', 1_400_000],
    ]);

    const result = computeReceitaComparativo({
      selectedRange: {
        start: new Date('2026-06-16T00:00:00.000Z'),
        end: new Date('2026-07-15T23:59:59.999Z'),
      },
      mode: 'previous-window',
      currentValue: 1_400_000,
      resolveValueForRange: range => {
        const key = `${range.start.toISOString().slice(0, 10)}|${range.end.toISOString().slice(0, 10)}`;
        return valuesByRange.get(key) ?? 1_000_000;
      },
      computeSafePercent: computeSafeMoMPercent,
    });

    expect(result.context).toBe('período anterior');
    expect(result.percent).toBe(40);
  });

  it('deve retornar comparativo com fallback quando base anterior for baixa', () => {
    const result = computeReceitaComparativo({
      selectedRange: {
        start: new Date('2026-07-01T00:00:00.000Z'),
        end: new Date('2026-07-31T23:59:59.999Z'),
      },
      mode: 'month',
      currentValue: 720_000,
      resolveValueForRange: () => 50_000,
      computeSafePercent: computeSafeMoMPercent,
    });

    expect(result.percent).toBe(500);
  });

  it('deve buscar janela anterior com base válida quando a imediatamente anterior é zero', () => {
    const result = computeReceitaComparativo({
      selectedRange: {
        start: new Date('2026-07-01T00:00:00.000Z'),
        end: new Date('2026-07-31T23:59:59.999Z'),
      },
      mode: 'month',
      currentValue: 1_200_000,
      resolveValueForRange: range => {
        const ym = range.start.toISOString().slice(0, 7);
        if (ym === '2026-06') return 0;
        if (ym === '2026-05') return 1_000_000;
        return 0;
      },
      computeSafePercent: computeSafeMoMPercent,
    });

    expect(result.percent).toBe(20);
  });

  it('deve usar fallback de comparativo quando não houver base histórica', () => {
    const result = computeReceitaComparativo({
      selectedRange: {
        start: new Date('2026-07-01T00:00:00.000Z'),
        end: new Date('2026-07-31T23:59:59.999Z'),
      },
      mode: 'month',
      currentValue: 900_000,
      resolveValueForRange: () => 0,
      computeSafePercent: computeSafeMoMPercent,
    });

    expect(result.percent).toBe(500);
  });

  it('deve excluir transferências e ajustes do fluxo operacional real', () => {
    const statements = [
      { date: '2026-07-10', type: 'Income', value: 500_000, description: 'Recebimento cliente' },
      { date: '2026-07-11', type: 'Expense', value: 100_000, description: 'Pagamento fornecedor' },
      { date: '2026-07-12', type: 'Income', value: 900_000, description: 'Transferência entre contas' },
      { date: '2026-07-13', type: 'Expense', value: 800_000, description: 'Ajuste interno de saldo' },
    ];

    const result = aggregateOperationalCashFlow({
      statements,
      start: new Date('2026-07-01T00:00:00.000Z'),
      end: new Date('2026-07-31T23:59:59.999Z'),
      getDate: statement => new Date(`${statement.date}T00:00:00.000Z`),
      getAmount: statement => statement.value,
      isOutflow: statement => statement.type === 'Expense',
      isOperational: isOperationalStatement,
    });

    expect(result.entradas).toBe(500_000);
    expect(result.saidas).toBe(100_000);
    expect(result.fluxoReal).toBe(400_000);
  });

  it('deve somar pagamentos previstos no período independente do status da parcela', () => {
    const installments = [
      { dueDate: '2026-07-10', amount: 300_000, status: 'PAID' },
      { dueDate: '2026-07-12', amount: 500_000, status: 'ABERTO' },
      { dueDate: '2026-08-01', amount: 700_000, status: 'ABERTO' },
    ];

    const result = sumPlannedPaymentsInRange({
      installments,
      inRange: installment => installment.dueDate >= '2026-07-01' && installment.dueDate <= '2026-07-31',
      getPlannedAmount: installment => installment.amount,
    });

    expect(result).toBe(800_000);
  });

  it('deve somar apenas provisões de recebimento operacionais no FC projetado', () => {
    const movements = [
      { projectionDate: '2026-07-05', type: 'Income', amount: 900_000, description: 'Medição Baturité' },
      { projectionDate: '2026-07-06', type: 'Income', amount: 200_000, description: 'Transferência entre contas' },
      { projectionDate: '2026-07-07', type: 'Expense', amount: 120_000, description: 'Pagamento fornecedor' },
      { projectionDate: '2026-07-08', type: 'Income', amount: 300_000, description: 'Ajuste interno' },
    ];

    const result = aggregateProjectedReceipts({
      movements,
      start: new Date('2026-07-01T00:00:00.000Z'),
      end: new Date('2026-07-31T23:59:59.999Z'),
      getProjectionDate: movement => new Date(`${movement.projectionDate}T00:00:00.000Z`),
      getAmount: movement => movement.amount,
      isInflow: movement => movement.type === 'Income',
      isProjectedOperational: isProjectedOperationalMovement,
    });

    expect(result).toBe(900_000);
  });
});
