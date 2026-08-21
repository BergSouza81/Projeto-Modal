import { describe, expect, it } from 'vitest';
import { SiengeBancoSnapshot } from '../bancoData';
import { mergeBackupFinanceDatasets } from '../modules/financeiro/services/backupSnapshotMerge';

function createBaseSnapshot(): SiengeBancoSnapshot {
  return {
    obras: { items: [{ id: 1, name: 'Obra A', companyName: 'Cliente A' }] },
    clientes: { items: [{ id: 1, name: 'Cliente A' }] },
    empresas: { items: [{ id: 1, name: 'Empresa A' }] },
    compras: { items: [] },
    financeiro: {
      periodoFiltro: { startDate: '2026-01-01', endDate: '2026-01-31' },
      datasets: {
        contasCorrentes: { items: [] },
        saldosContas: { items: [] },
        extratoContas: { items: [] },
        contasPagarParcelas: { items: [] },
      },
    },
    usuarios: { items: [] },
    insumos: { items: [] },
  };
}

describe('mergeBackupFinanceDatasets', () => {
  it('deve mapear NFpg, Rfaturada e CustoReal para os datasets financeiros corretos', () => {
    const base = createBaseSnapshot();
    const merged = mergeBackupFinanceDatasets(base, {
      startDate: '2026-02-01',
      endDate: '2026-02-28',
      nfpg: { total: 2, items: [{ id: 'nf-1' }, { id: 'nf-2' }] },
      rfaturada: { total: 1, items: [{ id: 'mov-1' }] },
      custoReal: { total: 3, items: [{ id: 'cr-1' }, { id: 'cr-2' }, { id: 'cr-3' }] },
    });

    expect(merged.financeiro.periodoFiltro).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });

    expect(merged.financeiro.datasets?.notasFiscaisCompra?.total).toBe(2);
    expect(merged.financeiro.datasets?.notasFiscaisCompra?.items).toHaveLength(2);

    expect(merged.financeiro.datasets?.movimentacoesCaixaBancos?.total).toBe(1);
    expect(merged.financeiro.datasets?.movimentacoesCaixaBancos?.items).toHaveLength(1);

    expect(merged.financeiro.datasets?.custoReal?.total).toBe(3);
    expect(merged.financeiro.datasets?.custoReal?.items).toHaveLength(3);
  });

  it('deve preservar datasets financeiros existentes nao sobrescritos', () => {
    const base = createBaseSnapshot();
    const merged = mergeBackupFinanceDatasets(base, {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      nfpg: { total: 0, items: [] },
      rfaturada: { total: 0, items: [] },
      custoReal: { total: 0, items: [] },
    });

    expect(merged.financeiro.datasets?.contasCorrentes).toBeDefined();
    expect(merged.financeiro.datasets?.saldosContas).toBeDefined();
    expect(merged.financeiro.datasets?.extratoContas).toBeDefined();
    expect(merged.financeiro.datasets?.contasPagarParcelas).toBeDefined();
  });

  it('deve usar o payload de Rfaturada como origem padrao da receita operacional quando a colecao dedicada nao vier pronta', () => {
    const base = createBaseSnapshot();
    const merged = mergeBackupFinanceDatasets(base, {
      startDate: '2026-04-01',
      endDate: '2026-04-30',
      nfpg: { total: 0, items: [] },
      rfaturada: { total: 2, items: [{ id: 'receita-1' }, { id: 'receita-2' }] },
      custoReal: { total: 0, items: [] },
    });

    expect(merged.financeiro.datasets?.contasReceberOperacional?.total).toBe(2);
    expect(merged.financeiro.datasets?.contasReceberOperacional?.items).toHaveLength(2);
  });
});
