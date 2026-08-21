import { mergeBackupFinanceDatasets } from '../../financeiro/services/backupSnapshotMerge';
import { loadNfpgBackupData, syncNfpgBackup } from '../../financeiro/api/nfpgBackupApi';
import { loadRfaturadaBackupData, syncRfaturadaBackup } from '../../financeiro/api/rfaturadaBackupApi';
import { loadCustoRealBackupData, syncCustoRealBackup } from '../../financeiro/api/custoRealBackupApi';
import { loadRecebimentoCaixaBackupData, syncRecebimentoCaixaBackup } from '../../financeiro/api/recebimentoCaixaBackupApi';
import { syncFluxoCaixaBackup } from '../../fluxo_caixa/api/fluxoCaixaBackupApi';
import { SiengeBancoSnapshot } from '../../../bancoData';

type DateRange = {
  startDate: string;
  endDate: string;
};

export type NfpgBackupData = Awaited<ReturnType<typeof loadNfpgBackupData>>;
export type RfaturadaBackupData = Awaited<ReturnType<typeof loadRfaturadaBackupData>>;
export type CustoRealBackupData = Awaited<ReturnType<typeof loadCustoRealBackupData>>;
export type RecebimentoCaixaBackupData = Awaited<ReturnType<typeof loadRecebimentoCaixaBackupData>>;

export type NfpgSyncData = Awaited<ReturnType<typeof syncNfpgBackup>>;
export type RfaturadaSyncData = Awaited<ReturnType<typeof syncRfaturadaBackup>>;
export type CustoRealSyncData = Awaited<ReturnType<typeof syncCustoRealBackup>>;
export type RecebimentoCaixaSyncData = Awaited<ReturnType<typeof syncRecebimentoCaixaBackup>>;

export interface BackupWindowLoadResult {
  mergedSnapshot: SiengeBancoSnapshot;
  nfpgData: NfpgBackupData;
  rfaturadaData: RfaturadaBackupData;
  custoRealData: CustoRealBackupData;
  recebimentoCaixaData: RecebimentoCaixaBackupData;
}

export interface BackupWindowSyncResult {
  nfpgSync: NfpgSyncData;
  rfaturadaSync: RfaturadaSyncData;
  custoRealSync: CustoRealSyncData;
  recebimentoCaixaSync: RecebimentoCaixaSyncData;
  fluxoCaixaSync: Awaited<ReturnType<typeof syncFluxoCaixaBackup>>;
}

export async function loadBackupWindow(
  baseSnapshot: SiengeBancoSnapshot,
  range: DateRange,
): Promise<BackupWindowLoadResult> {
  const [nfpgData, rfaturadaData, custoRealData, recebimentoCaixaData] = await Promise.all([
    loadNfpgBackupData(range),
    loadRfaturadaBackupData(range),
    loadCustoRealBackupData(range),
    loadRecebimentoCaixaBackupData(range),
  ]);

  const mergedSnapshot = mergeBackupFinanceDatasets(baseSnapshot, {
    startDate: range.startDate,
    endDate: range.endDate,
    nfpg: {
      items: nfpgData.items,
      total: nfpgData.total,
    },
    rfaturada: {
      items: rfaturadaData.items,
      total: rfaturadaData.total,
    },
    custoReal: {
      items: custoRealData.items,
      total: custoRealData.total,
    },
    recebimentoCaixa: {
      items: recebimentoCaixaData.items,
      total: recebimentoCaixaData.total,
    },
  });

  return {
    mergedSnapshot,
    nfpgData,
    rfaturadaData,
    custoRealData,
    recebimentoCaixaData,
  };
}

export async function syncBackupWindowSources(): Promise<BackupWindowSyncResult> {
  const [nfpgSync, rfaturadaSync, custoRealSync, recebimentoCaixaSync, fluxoCaixaSync] = await Promise.all([
    syncNfpgBackup(),
    syncRfaturadaBackup(),
    syncCustoRealBackup(),
    syncRecebimentoCaixaBackup(),
    syncFluxoCaixaBackup(),
  ]);

  return {
    nfpgSync,
    rfaturadaSync,
    custoRealSync,
    recebimentoCaixaSync,
    fluxoCaixaSync,
  };
}
