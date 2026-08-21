import { describe, it, expect } from 'vitest';
import { buildCashFlowData } from './fluxoCaixaService';
import { format, addDays } from 'date-fns';

describe('fluxoCaixaService', () => {
  const mockFilters = {
    empresa: [],
    obra: [],
    fornecedor: [],
    tipoDocumento: []
  };

  const createMockSnapshot = (extratoContas = [], receivables = [], payables = [], saldos = []) => ({
    financeiro: {
      datasets: {
        extratoContas: { items: extratoContas },
        saldosContas: { items: saldos }
      }
    },
    receivables: { items: receivables },
    payables: { items: payables },
    movements: { items: [] },
    balances: { items: saldos }
  } as any);

  it('should return 0 for all KPIs when snapshot is null or empty', () => {
    const result = buildCashFlowData(null, '2026-01-01', '2026-01-31', mockFilters);
    
    expect(result.newKpis.entradasPrevistas).toBe('R$ 0,00');
    expect(result.newKpis.saidasPrevistas).toBe('R$ 0,00');
    expect(result.newKpis.saldoInicial).toBe('R$ 0,00');
  });

  it('should filter entradas and saidas based on the date range', () => {
    const recs = [
      { id: 1, amount: 100, dueDate: '2025-12-31' }, // Outside range
      { id: 2, amount: 200, dueDate: '2026-01-15' }, // Inside range
      { id: 3, amount: 300, dueDate: '2026-02-01' }  // Outside range
    ];
    const pays = [
      { id: 4, amount: 50, dueDate: '2025-12-31' }, // Outside
      { id: 5, amount: 150, dueDate: '2026-01-10' } // Inside
    ];

    const snapshot = createMockSnapshot([], recs as any, pays as any, []);
    const result = buildCashFlowData(snapshot, '2026-01-01', '2026-01-31', mockFilters);

    expect(result.newKpis.entradasPrevistas).toBe('R$ 200,00');
    expect(result.newKpis.saidasPrevistas).toBe('R$ 150,00');
    expect(result.newKpis.saldoPrevisto).toBe('R$ 50,00');
  });

  it('should calculate initial balance from extratoContas before the start date', () => {
    const extrato = [
      { movementDate: '2025-12-29', balance: 5000 },
      { movementDate: '2025-12-30', balance: 10000 },
      { movementDate: '2026-01-02', balance: 12000 } // After start date, should be ignored for saldoInicial
    ];

    // Current balances fallback (if extrato logic fails)
    const saldos = [{ balance: 2000 }];

    const snapshot = createMockSnapshot(extrato as any, [], [], saldos as any);
    const result = buildCashFlowData(snapshot, '2026-01-01', '2026-01-31', mockFilters);

    // It should pick the last balance before 2026-01-01, which is 10000 on 2025-12-30
    expect(result.newKpis.saldoInicial).toBe('R$ 10.000,00');
    expect(result.newKpis.saldoDisponivel).toBe('R$ 10.000,00');
  });

  it('should fallback to saldosContas if extratoContas has no entries before start date', () => {
    const extrato = [
      { movementDate: '2026-01-05', balance: 12000 } // Only after start date
    ];
    const saldos = [{ balance: 2000 }];

    const snapshot = createMockSnapshot(extrato as any, [], [], saldos as any);
    const result = buildCashFlowData(snapshot, '2026-01-01', '2026-01-31', mockFilters);

    // Should fallback to the simple sum of saldosContas
    expect(result.newKpis.saldoInicial).toBe('R$ 2.000,00');
  });

  it('should generate valid structures for tables and correctly accumulate balances', () => {
    // Initial balance = 1000
    // Jan 2 = +200 - 50 = +150 (accum = 1150)
    // Jan 5 = +0 - 100 = -100 (accum = 1050)
    
    const saldos = [{ balance: 1000 }];
    const recs = [
      { id: 1, amount: 200, dueDate: '2026-01-02' }
    ];
    const pays = [
      { id: 2, amount: 50, dueDate: '2026-01-02' },
      { id: 3, amount: 100, dueDate: '2026-01-05' }
    ];

    const snapshot = createMockSnapshot([], recs as any, pays as any, saldos as any);
    const result = buildCashFlowData(snapshot, '2026-01-01', '2026-01-31', mockFilters);

    // Assert dailyTable lengths
    expect(result.dailyTable.length).toBeGreaterThan(0);
    
    // Find Jan 2
    const jan2 = result.dailyTable.find((d: any) => d.data.includes('02/01'));
    expect(jan2).toBeDefined();
    expect(jan2!.entradas).toBe(200);
    expect(jan2!.saidas).toBe(50);
    expect(jan2!.saldoDia).toBe(150);
    expect(jan2!.saldoAcumulado).toBe(1150);

    // Find Jan 5
    const jan5 = result.dailyTable.find((d: any) => d.data.includes('05/01'));
    expect(jan5).toBeDefined();
    expect(jan5!.entradas).toBe(0);
    expect(jan5!.saidas).toBe(100);
    expect(jan5!.saldoDia).toBe(-100);
    expect(jan5!.saldoAcumulado).toBe(1050);
  });
});
