import { SiengeBancoSnapshot } from '../../../bancoData';

export type BackupDatasetPayload = {
  items: Array<Record<string, unknown>>;
  total: number;
};

export type BackupFinancePayload = {
  startDate: string;
  endDate: string;
  nfpg: BackupDatasetPayload;
  contasReceberOperacional?: BackupDatasetPayload;
  rfaturada: BackupDatasetPayload;
  custoReal: BackupDatasetPayload;
  recebimentoCaixa?: BackupDatasetPayload;
};

export function mergeBackupFinanceDatasets(
  base: SiengeBancoSnapshot,
  payload: BackupFinancePayload,
): SiengeBancoSnapshot {
  const fetchedAt = new Date().toISOString();

  return {
    ...base,
    financeiro: {
      ...base.financeiro,
      periodoFiltro: {
        startDate: payload.startDate,
        endDate: payload.endDate,
      },
      datasets: {
        ...(base.financeiro.datasets || {}),
        notasFiscaisCompra: {
          fetchedAt,
          total: payload.nfpg.total,
          pages: 1,
          items: payload.nfpg.items,
        },
        contasReceberOperacional: {
          fetchedAt,
          total: payload.contasReceberOperacional?.total ?? payload.rfaturada.total,
          pages: 1,
          items: payload.contasReceberOperacional?.items ?? payload.rfaturada.items,
        },
        movimentacoesCaixaBancos: {
          fetchedAt,
          total: payload.rfaturada.total,
          pages: 1,
          items: payload.rfaturada.items,
        },
        extratoContas: {
          fetchedAt,
          total: payload.rfaturada.total,
          pages: 1,
          items: payload.rfaturada.items,
        },
        custoReal: {
          ...base.financeiro?.datasets?.custoReal,
          items: payload.custoReal.items,
          total: payload.custoReal.total,
          fetchedAt,
        },
        ...(payload.recebimentoCaixa
          ? {
              movimentacoesCaixaBancos: {
                ...base.financeiro?.datasets?.movimentacoesCaixaBancos,
                items: payload.recebimentoCaixa.items,
                total: payload.recebimentoCaixa.total,
                fetchedAt,
              },
            }
          : {}),
      },
    },
  };
}
