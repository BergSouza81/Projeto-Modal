import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildDashboardDataFromSnapshot, SiengeBancoSnapshot } from '../bancoData';
import { mergeBackupFinanceDatasets } from '../modules/financeiro/services/backupSnapshotMerge';

function loadJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, 'utf8')) as T;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function inRange(date: Date | null | undefined, start: Date, end: Date): boolean {
  if (!date) {
    return false;
  }

  return date >= start && date <= end;
}

function filterByDateRange(
  items: Array<Record<string, unknown>>,
  dateKeys: string[],
  startDate: string,
  endDate: string,
): Array<Record<string, unknown>> {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);

  return items.filter(item => {
    const candidate = dateKeys
      .map(key => parseDate(item[key]))
      .find((value): value is Date => value !== null);

    return inRange(candidate, start, end);
  });
}

function buildSnapshotForRange(startDate: string, endDate: string): SiengeBancoSnapshot {
  const repoRoot = process.cwd();

  const baseSnapshot = {
    obras: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'Obras', 'obras.json')),
    clientes: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'Relatorio', 'clientes.json')),
    empresas: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'Relatorio', 'empresas.json')),
    compras: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'Compras', 'compras.json')),
    financeiro: loadJson<Record<string, unknown>>(path.resolve(repoRoot, 'banco', 'Financeiro', 'financeiro.json')),
    usuarios: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'RH', 'usuarios.json')),
    insumos: loadJson<{ items: unknown[] }>(path.resolve(repoRoot, 'banco', 'Suprimentos', 'insumos.json')),
  } as unknown as SiengeBancoSnapshot;

  const nfpgCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'NFpg', 'nfpg-cache.json'),
  );
  const rfaturadaCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'Rfaturada', 'rfaturada-cache.json'),
  );
  const custoRealCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'CustoReal', 'custo-real-cache.json'),
  );

  const nfpgItems = filterByDateRange(
    nfpgCache.items || [],
    ['issueDate', 'movementDate', 'accountingDate', 'createdAt'],
    startDate,
    endDate,
  );

  const rfaturadaItems = filterByDateRange(
    rfaturadaCache.items || [],
    ['date', 'movementDate', 'accountingDate', 'bankMovementDate', 'paymentDate', 'settlementDate', 'createdAt'],
    startDate,
    endDate,
  );

  const custoRealItems = filterByDateRange(
    custoRealCache.items || [],
    ['eventDate', 'paymentDate', 'movementDate', 'date', 'accountingDate', 'dueDate', 'createdAt'],
    startDate,
    endDate,
  );

  return mergeBackupFinanceDatasets(baseSnapshot, {
    startDate,
    endDate,
    nfpg: { items: nfpgItems, total: nfpgItems.length },
    rfaturada: { items: rfaturadaItems, total: rfaturadaItems.length },
    custoReal: { items: custoRealItems, total: custoRealItems.length },
  });
}

describe('Auditoria de valores para apresentação', () => {
  it('imprime KPIs por período do cabeçalho', () => {
    const ranges = [
      { label: 'ultimos30', startDate: '2026-06-16', endDate: '2026-07-16', comparativoMode: 'previous-window' as const },
      { label: 'mesAtual', startDate: '2026-07-01', endDate: '2026-07-16', comparativoMode: 'month' as const },
      { label: 'trimestre', startDate: '2026-05-16', endDate: '2026-07-16', comparativoMode: 'previous-window' as const },
    ] as const;

    const output: Array<Record<string, number | string | null>> = [];

    for (const range of ranges) {
      const snapshot = buildSnapshotForRange(range.startDate, range.endDate);
      const result = buildDashboardDataFromSnapshot(
        snapshot,
        {
          obra: 'Todas',
          periodo: 'Este Mês',
          cliente: 'Todos',
          empresa: 'Todas',
          responsavel: 'Todos',
        },
        { startDate: range.startDate, endDate: range.endDate },
        range.comparativoMode,
      );

      const k = result.kpis;
      output.push({
        label: range.label,
        startDate: range.startDate,
        endDate: range.endDate,
        receitaContratadaMi: k.receitaContratada,
        receitaFaturadaMi: k.receitaFaturada ?? null,
        custoRealMi: k.custoReal,
        margemRealPct: k.margemReal,
        fluxoCaixaProjetadoMi: k.fluxoCaixaProjetado ?? null,
        provisaoRecebimentosMi: k.provisaoRecebimentos ?? null,
        provisaoPagamentosMi: k.provisaoPagamentos ?? null,
        fluxoCaixaRealMi: k.fluxoCaixaReal ?? null,
        desvioOrcamentarioPct: k.desvioOrcamentario ?? null,
        desvioRastreioQuantidade: k.desvioRastreioQuantidade ?? null,
        desvioRastreioResumo: k.desvioRastreioResumo ?? null,
        receitaContratadaVsMesAnteriorPct: k.receitaContratadaVsMesAnterior ?? null,
        receitaContratadaComparativoContext: k.receitaContratadaComparativoContext ?? null,
      });
    }

    writeFileSync(
      path.resolve(process.cwd(), 'banco', 'Relatorio', 'presentation-kpis.json'),
      JSON.stringify(output, null, 2),
      'utf8',
    );

    expect(true).toBe(true);
  });
});
