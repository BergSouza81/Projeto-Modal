import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  buildDashboardDataFromSnapshot,
  getFilterOptionsFromSnapshot,
  SiengeBancoSnapshot,
} from '../bancoData';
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

function inRange(date: Date | null, start: Date, end: Date): boolean {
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

function buildSnapshotForPrintRange(): SiengeBancoSnapshot {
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

  const startDate = '2026-06-13';
  const endDate = '2026-07-13';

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

describe('Validação de valores do print - Aba Financeiro', () => {
  it('deve manter coerência dos KPIs financeiros com filtro da UI e dados sincronizados', () => {
    const snapshot = buildSnapshotForPrintRange();

    const result = buildDashboardDataFromSnapshot(snapshot, {
      obra: 'Todas',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos',
    });

    const receitaMi = result.kpis.receitaContratada;
    const custoRealMi = result.kpis.custoReal;
    const margemReal = result.kpis.margemReal;
    const fluxoProjetadoMi = result.kpis.fluxoCaixaProjetado || 0;
    const fluxoRealMi = result.kpis.fluxoCaixaReal || 0;
    const desvio = result.kpis.desvioOrcamentario || 0;

    expect(receitaMi).toBeGreaterThanOrEqual(0);
    expect(result.kpis.receitaFaturada || 0).toBeGreaterThanOrEqual(0);
    expect(custoRealMi).toBeGreaterThanOrEqual(0);

    if (Math.abs(receitaMi) < 0.000001) {
      expect(margemReal).toBe(0);
    } else {
      const expectedMargem = parseFloat((((receitaMi - custoRealMi) / receitaMi) * 100).toFixed(2));
      expect(margemReal).toBeCloseTo(expectedMargem, 0);
    }

    if (Math.abs(fluxoProjetadoMi) < 0.000001) {
      expect(desvio).toBe(0);
    } else {
      const expectedDesvio = parseFloat((((fluxoRealMi - fluxoProjetadoMi) / Math.abs(fluxoProjetadoMi)) * 100).toFixed(1));
      expect(desvio).toBeCloseTo(expectedDesvio, 0);
    }
  });

  it('deve manter consistência de fórmula de desvio em todas as obras disponíveis', () => {
    const snapshot = buildSnapshotForPrintRange();
    const options = getFilterOptionsFromSnapshot(snapshot);

    for (const obra of options.obras) {
      const result = buildDashboardDataFromSnapshot(snapshot, {
        obra,
        periodo: 'Este Mês',
        cliente: 'Todos',
        empresa: 'Todas',
        responsavel: 'Todos',
      });

      const projetadoMi = result.kpis.fluxoCaixaProjetado || 0;
      const realMi = result.kpis.fluxoCaixaReal || 0;
      const desvio = result.kpis.desvioOrcamentario || 0;

      expect(Number.isFinite(projetadoMi)).toBe(true);
      expect(Number.isFinite(realMi)).toBe(true);
      expect(Number.isFinite(desvio)).toBe(true);

      if (Math.abs(projetadoMi) < 0.000001) {
        expect(desvio).toBe(0);
      } else {
        const expected = parseFloat((((realMi - projetadoMi) / Math.abs(projetadoMi)) * 100).toFixed(1));
        expect(desvio).toBeCloseTo(expected, 0);
      }
    }
  });
});
