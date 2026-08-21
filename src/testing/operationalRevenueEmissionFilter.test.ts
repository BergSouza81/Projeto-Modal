import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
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

function inRange(date: Date | null, start: Date, end: Date): boolean {
  if (!date) {
    return false;
  }

  return date >= start && date <= end;
}

function getEmissionDate(entry: Record<string, unknown>) {
  return parseDate(
    (entry.issueDate as string | undefined)
    || (entry.emissionDate as string | undefined)
    || (entry.invoiceDate as string | undefined)
    || (entry.documentIssueDate as string | undefined)
    || (entry.date as string | undefined)
    || null,
  );
}

function normalizeTag(value: unknown) {
  return typeof value === 'string' ? value.toUpperCase() : '';
}

function passesOperationalEmissionFilter(entry: Record<string, unknown>) {
  const selectionType = normalizeTag(entry.selectionType);
  const selectionOk = selectionType === '' || selectionType === 'I';

  const rawOrigins = entry.originsIds ?? entry.originsId ?? entry.originId ?? null;
  const origins = Array.isArray(rawOrigins)
    ? rawOrigins.map(value => String(value).toUpperCase())
    : String(rawOrigins ?? '')
      .split(',')
      .map(value => value.trim().toUpperCase())
      .filter(Boolean);

  const originOk = origins.length === 0 || origins.includes('CR');

  const type = normalizeTag(entry.type ?? entry.statementType ?? entry.entryType ?? entry.movementType);
  const outflow = /(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE)/.test(type);
  const inflow = type === '' || /(ENTRADA|RECEITA|INCOME|CREDIT|CR[EÉ]DITO)/.test(type);
  const movementTag = normalizeTag([
    entry.documentNumber,
    entry.documentId,
    entry.title,
    entry.description,
    entry.history,
    entry.notes,
    entry.invoiceNumber,
    entry.nfNumber,
    entry.nfeNumber,
    entry.statementTypeNotes,
  ].join(' '));
  const internalMovement = /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(movementTag);

  const rawNumber = [entry.documentNumber, entry.number, entry.invoiceNumber, entry.nfNumber, entry.nfeNumber, entry.billId]
    .map(value => String(value ?? '').trim())
    .find(value => value !== '');
  const hasNumber = !!rawNumber && /\d/.test(rawNumber);

  const docTag = normalizeTag([
    entry.documentId,
    entry.documentType,
    entry.sourceDocumentType,
    entry.documentOrigin,
    entry.originType,
    entry.statementTypeNotes,
    rawNumber,
  ].join(' '));

  let hasInvoiceDocument = hasNumber && /(NFSE|NFS\s*-?\s*E|\bNFS\b|\bNF\b|NOTA\s*FISCAL|\bNFE\b|NF\s*-?\s*E|\bDANFE\b)/.test(docTag);
  if (!hasInvoiceDocument && hasNumber) {
    const nonFiscalTag = normalizeTag([
      entry.documentNumber,
      entry.title,
      entry.description,
      entry.history,
      entry.notes,
      entry.statementTypeNotes,
    ].join(' '));

    hasInvoiceDocument = !/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE)/.test(nonFiscalTag);
  }

  return selectionOk && originOk && inflow && !outflow && !internalMovement && hasInvoiceDocument;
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

  const rfaturadaCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'Rfaturada', 'rfaturada-cache.json'),
  );

  const nfpgCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'NFpg', 'nfpg-cache.json'),
  );

  const custoRealCache = loadJson<{ items: Array<Record<string, unknown>> }>(
    path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'CustoReal', 'custo-real-cache.json'),
  );

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);

  const rfaturadaItems = (rfaturadaCache.items || []).filter(entry => inRange(getEmissionDate(entry), start, end));
  const nfpgItems = (nfpgCache.items || []).filter(entry => inRange(getEmissionDate(entry), start, end));
  const custoRealItems = (custoRealCache.items || []).filter(entry => inRange(getEmissionDate(entry), start, end));

  return mergeBackupFinanceDatasets(baseSnapshot, {
    startDate,
    endDate,
    nfpg: { items: nfpgItems, total: nfpgItems.length },
    rfaturada: { items: rfaturadaItems, total: rfaturadaItems.length },
    custoReal: { items: custoRealItems, total: custoRealItems.length },
  });
}

describe('Receita operacional por emissão (I/CR)', () => {
  it('mantém o KPI alinhado ao filtro de emissão do Sienge', () => {
    const startDate = '2026-06-20';
    const endDate = '2026-07-20';

    const snapshot = buildSnapshotForRange(startDate, endDate);
    const result = buildDashboardDataFromSnapshot(
      snapshot,
      {
        obra: 'Todas',
        periodo: 'Este Mês',
        cliente: 'Todos',
        empresa: 'Todas',
        responsavel: 'Todos',
      },
      { startDate, endDate },
      'previous-window',
    );

    const operacionalEntries = ((snapshot.financeiro.datasets?.contasReceberOperacional?.items || []) as Array<Record<string, unknown>>)
      .filter(passesOperationalEmissionFilter);

    const expected = operacionalEntries.reduce((sum, entry) => {
      const value = typeof entry.netValue === 'number'
        ? entry.netValue
        : typeof entry.netAmount === 'number'
          ? entry.netAmount
          : typeof entry.value === 'number'
            ? entry.value
            : Number(entry.value ?? 0);
      return sum + Math.abs(Number.isFinite(value) ? value : 0);
    }, 0);

    const actual = (result.kpis.receitaContratada || 0) * 1_000_000;

    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(5_000);
  });

  it('filtra a receita operacional pela empresa selecionada', () => {
    const snapshot = {
      obras: {
        items: [
          { id: 1, name: 'Obra A', companyName: 'Cliente A', createdBy: 'Gestor', modifiedBy: 'Gestor' },
        ],
      },
      clientes: { items: [{ id: 10, name: 'Cliente A' }] },
      empresas: {
        items: [
          { id: 1, name: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA', tradeName: 'DINAMICA EMPREENDIMENTOS' },
          { id: 2, name: 'JFK CONSTRUÇÕES LTDA', tradeName: 'JFK CONSTRUÇÕES' },
        ],
      },
      compras: { items: [] },
      financeiro: {
        periodoFiltro: { startDate: '2026-01-01', endDate: '2026-07-21' },
        datasets: {
          contasCorrentes: { items: [] },
          saldosContas: { items: [] },
          extratoContas: { items: [] },
          notasFiscaisCompra: { items: [] },
          contasPagarParcelas: { items: [] },
          contasReceberParcelas: { items: [] },
          contasReceberOperacional: {
            items: [
              { id: 1, companyId: 1, companyName: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA', buildingId: 1, issueDate: '2026-07-10', documentId: 'NFSE', documentNumber: 'NFSE.1001', type: 'Income', value: 1_000_000, selectionType: 'I', originsIds: 'CR' },
              { id: 2, companyId: 2, companyName: 'JFK CONSTRUÇÕES LTDA', buildingId: 1, issueDate: '2026-07-10', documentId: 'NFSE', documentNumber: 'NFSE.2001', type: 'Income', value: 2_000_000, selectionType: 'I', originsIds: 'CR' },
            ],
          },
          movimentacoesCaixaBancos: { items: [] },
          custoReal: { items: [] },
        },
      },
      usuarios: { items: [] },
      insumos: { items: [] },
    } as unknown as SiengeBancoSnapshot;

    const dinamica = buildDashboardDataFromSnapshot(
      snapshot,
      { obra: 'Todas', periodo: 'Este Mês', cliente: 'Todos', empresa: 'DINAMICA EMPREENDIMENTOS', responsavel: 'Todos' },
      { startDate: '2026-07-01', endDate: '2026-07-31' },
    );
    const jfk = buildDashboardDataFromSnapshot(
      snapshot,
      { obra: 'Todas', periodo: 'Este Mês', cliente: 'Todos', empresa: 'JFK CONSTRUÇÕES', responsavel: 'Todos' },
      { startDate: '2026-07-01', endDate: '2026-07-31' },
    );

    expect(dinamica.kpis.receitaContratada).toBe(1);
    expect(jfk.kpis.receitaContratada).toBe(2);
  });

  it('não zera a receita operacional quando a empresa é filtrada e a obra permanece em Todas', () => {
    const snapshot = {
      obras: {
        items: [
          { id: 1, name: 'IFCE CONSTRUÇÃO ESPAÇO DE VIVÊNCIA - CAMOCIM', companyName: 'Cliente A', createdBy: 'Gestor', modifiedBy: 'Gestor' },
        ],
      },
      clientes: { items: [{ id: 10, name: 'Cliente A' }] },
      empresas: {
        items: [
          { id: 1, name: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA', tradeName: 'DINAMICA EMPREENDIMENTOS' },
        ],
      },
      compras: { items: [] },
      financeiro: {
        periodoFiltro: { startDate: '2026-01-01', endDate: '2026-01-31' },
        datasets: {
          contasCorrentes: { items: [] },
          saldosContas: { items: [] },
          extratoContas: { items: [] },
          notasFiscaisCompra: { items: [] },
          contasPagarParcelas: { items: [] },
          contasReceberParcelas: { items: [] },
          contasReceberOperacional: {
            items: [
              {
                companyId: 1,
                companyName: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA',
                costCenterId: 279,
                costCenterLabel: '279 - UNIDADE NUTRICIONAL DO CAMPUS CAMOCIM - IFCE',
                issueDate: '2026-01-27',
                documentNumber: 'NFSE.1632',
                type: 'Income',
                value: 84859.21,
                selectionType: 'I',
                originsIds: 'CR',
                sourceEndpoint: 'faturamento-validado-pdf',
              },
            ],
          },
          movimentacoesCaixaBancos: { items: [] },
          custoReal: { items: [] },
        },
      },
      usuarios: { items: [] },
      insumos: { items: [] },
    } as unknown as SiengeBancoSnapshot;

    const result = buildDashboardDataFromSnapshot(
      snapshot,
      { obra: 'Todas', periodo: 'Este Mês', cliente: 'Todos', empresa: 'DINAMICA EMPREENDIMENTOS', responsavel: 'Todos' },
      { startDate: '2026-01-01', endDate: '2026-01-31' },
    );

    expect(result.kpis.receitaContratada).toBe(0.08);
  });

  it('exclui repasses internos da Dinamica no total de janeiro', () => {
    const snapshot = {
      obras: {
        items: [
          { id: 1, name: 'Obra A', companyName: 'Cliente A', createdBy: 'Gestor', modifiedBy: 'Gestor' },
        ],
      },
      clientes: { items: [{ id: 10, name: 'Cliente A' }] },
      empresas: {
        items: [
          { id: 1, name: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA', tradeName: 'DINAMICA EMPREENDIMENTOS' },
        ],
      },
      compras: { items: [] },
      financeiro: {
        periodoFiltro: { startDate: '2026-01-01', endDate: '2026-01-31' },
        datasets: {
          contasCorrentes: { items: [] },
          saldosContas: { items: [] },
          extratoContas: { items: [] },
          notasFiscaisCompra: { items: [] },
          contasPagarParcelas: { items: [] },
          contasReceberParcelas: { items: [] },
          contasReceberOperacional: {
            items: [
              {
                companyId: 1,
                companyName: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA',
                buildingId: 1,
                issueDate: '2026-01-01',
                documentNumber: 'EMFI.CTR 1356',
                description: 'BANCO SANTANDER (BRASIL) S.A.',
                type: 'Income',
                value: 150_000,
                selectionType: 'I',
                originsIds: 'CR',
              },
              {
                companyId: 1,
                companyName: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA',
                buildingId: 1,
                issueDate: '2026-01-15',
                documentNumber: 'NFSE.9999',
                description: 'CLIENTE VALIDO',
                type: 'Income',
                value: 2_920_116.05,
                selectionType: 'I',
                originsIds: 'CR',
              },
            ],
          },
          movimentacoesCaixaBancos: { items: [] },
          custoReal: { items: [] },
        },
      },
      usuarios: { items: [] },
      insumos: { items: [] },
    } as unknown as SiengeBancoSnapshot;

    const result = buildDashboardDataFromSnapshot(
      snapshot,
      { obra: 'Todas', periodo: 'Este Mês', cliente: 'Todos', empresa: 'DINAMICA EMPREENDIMENTOS', responsavel: 'Todos' },
      { startDate: '2026-01-01', endDate: '2026-01-31' },
    );

    expect(result.kpis.receitaContratada).toBeCloseTo(2.92, 2);
  });
});
