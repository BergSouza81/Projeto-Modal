import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs/promises';
import path from 'path';
import type { IncomingMessage } from 'node:http';
import XLSX from 'xlsx';
import { chromium } from 'playwright';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { buildBackupSyncWindow } from './src/modules/financeiro/services/backupSyncWindow';
import { getLegacyBackupSnapshotFiles } from './src/modules/financeiro/services/backupArtifacts';
import { exec } from 'child_process';
import util from 'util';
const execAsync = util.promisify(exec);

const FINANCEIRO_BACKUP_DIR = path.resolve(__dirname, 'public', 'banco', 'backup', 'Financeiro');
const NFPG_BACKUP_DIR = path.resolve(FINANCEIRO_BACKUP_DIR, 'NFpg');
const NFPG_CACHE_FILE = path.resolve(NFPG_BACKUP_DIR, 'nfpg-cache.json');
const NFPG_STATE_FILE = path.resolve(NFPG_BACKUP_DIR, 'sync-state.json');
const RFATURADA_BACKUP_DIR = path.resolve(FINANCEIRO_BACKUP_DIR, 'Rfaturada');
const RFATURADA_CACHE_FILE = path.resolve(RFATURADA_BACKUP_DIR, 'rfaturada-cache.json');
const RFATURADA_STATE_FILE = path.resolve(RFATURADA_BACKUP_DIR, 'sync-state.json');
const RFATURADA_COMPANY_BACKUP_DIR = path.resolve(__dirname, 'banco', 'Financeiro', 'ReceitaOperacional');
const CUSTO_REAL_BACKUP_DIR = path.resolve(__dirname, 'banco', 'Financeiro', 'CustoRealAcumulado');
const CUSTO_REAL_CACHE_FILE = path.resolve(CUSTO_REAL_BACKUP_DIR, 'custo_real_Todas.json');
const CUSTO_REAL_STATE_FILE = path.resolve(CUSTO_REAL_BACKUP_DIR, 'sync-state.json');
const RECEBIMENTO_CAIXA_BACKUP_DIR = path.resolve(__dirname, 'banco', 'Financeiro', 'RecebimentoCaixa');
const RECEBIMENTO_CAIXA_CACHE_FILE = path.resolve(RECEBIMENTO_CAIXA_BACKUP_DIR, 'recebimento_caixa_Todas.json');
const RECEBIMENTO_CAIXA_STATE_FILE = path.resolve(RECEBIMENTO_CAIXA_BACKUP_DIR, 'sync-state.json');
const SUPRIMENTOS_BACKUP_DIR = path.resolve(__dirname, 'public', 'banco', 'backup', 'Suprimentos');
const FINANCEIRO_SNAPSHOT_FILE = path.resolve(__dirname, 'banco', 'financeiro.json');
const NFPG_MIN_DATE = '2026-01-01';
const NFPG_MAX_DATE = new Date().toISOString().slice(0, 10);
const RFATURADA_CACHE_SCHEMA_VERSION = 2;

type SiengeEnv = {
  subdomain: string;
  accessName: string;
  token: string;
  baseUrl?: string;
};

const inFlightSync = new Map<string, Promise<unknown>>();

async function runSharedSync<T>(key: string, action: () => Promise<T>) {
  const pending = inFlightSync.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const execution = action().finally(() => {
    inFlightSync.delete(key);
  });

  inFlightSync.set(key, execution as Promise<unknown>);
  return execution;
}

function sanitizeBackupFileName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function normalizeDateForCompare(value: unknown) {
  const text = String(value ?? '').trim();
  if (!text) {
    return '';
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month}-${day}`;
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (brMatch) {
    const [, day, month, year] = brMatch;
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  return toIsoDate(parsed);
}

function clampIsoDate(value: string) {
  if (value < NFPG_MIN_DATE) return NFPG_MIN_DATE;
  if (value > NFPG_MAX_DATE) return NFPG_MAX_DATE;
  return value;
}

function getInvoiceDate(invoice: Record<string, unknown>) {
  const raw =
    (invoice.issueDate as string | undefined) ||
    (invoice.movementDate as string | undefined) ||
    (invoice.accountingDate as string | undefined) ||
    (invoice.createdAt as string | undefined) ||
    '';
  return normalizeDateForCompare(raw);
}

function getInvoiceKey(invoice: Record<string, unknown>) {
  if (invoice.billId != null) {
    return String(invoice.billId);
  }

  return [
    invoice.companyId ?? '-',
    invoice.number ?? '-',
    getInvoiceDate(invoice),
    invoice.supplierId ?? '-',
  ].join(':');
}

function getMovementDate(movement: Record<string, unknown>) {
  const raw =
    (movement.issueDate as string | undefined) ||
    (movement.emissionDate as string | undefined) ||
    (movement.invoiceDate as string | undefined) ||
    (movement.documentIssueDate as string | undefined) ||
    (movement.date as string | undefined) ||
    (movement.movementDate as string | undefined) ||
    (movement.accountingDate as string | undefined) ||
    (movement.bankMovementDate as string | undefined) ||
    (movement.paymentDate as string | undefined) ||
    (movement.settlementDate as string | undefined) ||
    (movement.createdAt as string | undefined) ||
    '';
  return normalizeDateForCompare(raw);
}

function getMovementKey(movement: Record<string, unknown>) {
  if (movement.id != null) {
    return String(movement.id);
  }

  if (movement.billId != null || movement.installmentId != null) {
    return [
      movement.billId ?? '-',
      movement.installmentId ?? '-',
      getMovementDate(movement),
      movement.value ?? movement.amount ?? movement.totalAmount ?? movement.expectedAmount ?? '-'
    ].join(':');
  }

  return [
    movement.companyId ?? '-',
    movement.accountNumber ?? '-',
    movement.documentNumber ?? '-',
    getMovementDate(movement),
    movement.value ?? movement.amount ?? '-',
  ].join(':');
}

function parseNumber(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function pickNumber(source: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const parsed = parseNumber(source[key]);
    if (parsed !== 0) {
      return parsed;
    }
  }

  return 0;
}

function getCustoRealDate(entry: Record<string, unknown>) {
  const raw =
    (entry.eventDate as string | undefined) ||
    (entry.paymentDate as string | undefined) ||
    (entry.movementDate as string | undefined) ||
    (entry.date as string | undefined) ||
    (entry.accountingDate as string | undefined) ||
    (entry.dueDate as string | undefined) ||
    (entry.createdAt as string | undefined) ||
    '';
  return String(raw).slice(0, 10);
}

function getCustoRealKey(entry: Record<string, unknown>) {
  if (entry.id != null) {
    return String(entry.id);
  }

  return [
    entry.companyId ?? '-',
    entry.buildingId ?? '-',
    entry.documentNumber ?? entry.installmentNumber ?? '-',
    getCustoRealDate(entry),
    entry.eventAmount ?? entry.amount ?? entry.value ?? '-',
  ].join(':');
}

function classifyCustoRealCategory(entry: Record<string, unknown>) {
  const doc = [
    entry.description,
    entry.notes,
    entry.history,
    entry.documentNumber,
    entry.documentType,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  if (/(SALARIO|FOLHA|ENCARGO|INSS|FGTS|RESCISAO|BENEFICIO|VALE)/.test(doc)) {
    return 'MAO_DE_OBRA';
  }
  if (/(EMPREITEIR|TERCEIR|LOCACAO|LOCAÇÃO|MEDICAO|MEDIÇÃO|SERVICO|SERVIÇO)/.test(doc)) {
    return 'SERVICOS_TERCEIROS';
  }
  if (/(AGUA|ÁGUA|ENERGIA|LICENCA|LICENÇA|TAXA|ALVARA|ALVARÁ|ADMIN)/.test(doc)) {
    return 'CUSTOS_INDIRETOS';
  }

  return 'MATERIAIS';
}

function normalizeCustoRealInstallments(installments: Array<Record<string, unknown>>) {
  return installments
    .map(installment => {
      const movementsRaw = [installment.bankMovements, installment.movements].find(Array.isArray);
      const movements = Array.isArray(movementsRaw) ? (movementsRaw as Array<Record<string, unknown>>) : [];

      const paidByMovements = movements.reduce((sum, movement) => {
        const amount = Math.abs(pickNumber(movement, ['value', 'amount', 'paidAmount', 'settlementValue']));
        return sum + amount;
      }, 0);

      const nominal = Math.abs(pickNumber(installment, ['nominalAmount', 'totalAmount', 'amount', 'value']));
      const paidAmount = Math.abs(pickNumber(installment, ['paidAmount']));
      const eventAmount = paidByMovements > 0 ? paidByMovements : paidAmount > 0 ? paidAmount : nominal;

      return {
        id: installment.id ?? installment.installmentId ?? null,
        companyId: installment.companyId ?? null,
        buildingId: installment.buildingId ?? null,
        costCenterId: installment.costCenterId ?? null,
        documentNumber: installment.documentNumber ?? installment.number ?? installment.installmentNumber ?? null,
        documentType: installment.documentType ?? installment.originType ?? installment.sourceDocumentType ?? null,
        description: installment.description ?? installment.notes ?? installment.history ?? null,
        dueDate: installment.dueDate ?? null,
        paymentDate: installment.paymentDate ?? null,
        eventDate:
          installment.paymentDate ??
          installment.movementDate ??
          installment.accountingDate ??
          installment.dueDate ??
          installment.date ??
          installment.createdAt ??
          null,
        eventAmount,
        nominalAmount: nominal,
        paidAmount: paidByMovements > 0 ? paidByMovements : paidAmount,
        eventType: paidByMovements > 0 || paidAmount > 0 ? 'DESEMBOLSO' : 'OBRIGACAO',
        category: classifyCustoRealCategory(installment),
        sourceEndpoint: '/subsystems/financeiro/contas-a-pagar/parcelas',
        raw: installment,
      } as Record<string, unknown>;
    })
    .filter(item => pickNumber(item, ['eventAmount']) > 0);
}

function normalizeCustoRealStatements(statements: Array<Record<string, unknown>>) {
  const extractCostCenterIdFromHref = (href: unknown) => {
    if (typeof href !== 'string') {
      return null;
    }

    const match = href.match(/\/cost-center\/(\d+)/i);
    if (!match) {
      return null;
    }

    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const extractBudgetCostCenterId = (statement: Record<string, unknown>) => {
    const categories = Array.isArray(statement.budgetCategories)
      ? (statement.budgetCategories as Array<Record<string, unknown>>)
      : [];

    for (const category of categories) {
      const links = Array.isArray(category.links) ? (category.links as Array<Record<string, unknown>>) : [];
      for (const link of links) {
        if (String(link.rel ?? '').toLowerCase() !== 'cost-center') {
          continue;
        }

        const costCenterId = extractCostCenterIdFromHref(link.href);
        if (costCenterId !== null) {
          return costCenterId;
        }
      }
    }

    return null;
  };

  const parseTransferScopesFromDescription = (description: unknown) => {
    if (typeof description !== 'string') {
      return { originCostCenterId: null, destinationCostCenterId: null };
    }

    const normalized = description
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const transferMatch = normalized.match(/ORIGEM\s*(\d+)\s*[-/]\s*DESTINO\s*(\d+)/i);
    if (!transferMatch) {
      return { originCostCenterId: null, destinationCostCenterId: null };
    }

    const originCostCenterId = Number(transferMatch[1]);
    const destinationCostCenterId = Number(transferMatch[2]);

    return {
      originCostCenterId: Number.isFinite(originCostCenterId) ? originCostCenterId : null,
      destinationCostCenterId: Number.isFinite(destinationCostCenterId) ? destinationCostCenterId : null,
    };
  };

  const isStockConsumptionStatement = (statement: Record<string, unknown>, value: number) => {
    const statementType = String(statement.statementType ?? statement.type ?? '').toUpperCase();
    const statementNotes = String(statement.statementTypeNotes ?? '').toUpperCase();
    const description = String(statement.description ?? '').toUpperCase();
    const isOutflow = value < 0 || /(DEBIT|D[EÉ]BITO|SA[IÍ]DA|DESPESA|EXPENSE)/.test(statementType);

    if (!isOutflow) {
      return false;
    }

    const stockHint = /(ESTOQUE|TRANSFER|TRANSF\.|CONSUMO)/.test(`${statementType} ${statementNotes} ${description}`);
    return stockHint;
  };

  return statements
    .map(statement => {
      const value = pickNumber(statement, ['value', 'amount']);
      if (!isStockConsumptionStatement(statement, value)) {
        return null;
      }

      const budgetCostCenterId = extractBudgetCostCenterId(statement);
      const transferScopes = parseTransferScopesFromDescription(statement.description);
      const scopedCostCenterId = transferScopes.destinationCostCenterId ?? budgetCostCenterId;

      return {
        id: statement.id ?? null,
        companyId: statement.companyId ?? null,
        accountNumber: statement.accountNumber ?? null,
        documentNumber: statement.documentNumber ?? null,
        description: statement.description ?? statement.statementTypeNotes ?? null,
        eventDate: statement.date ?? statement.accountingDate ?? statement.createdAt ?? null,
        eventAmount: Math.abs(value),
        eventType: 'CONSUMO_ESTOQUE',
        category: 'CONSUMO_ESTOQUE',
        buildingId: scopedCostCenterId,
        costCenterId: scopedCostCenterId,
        originCostCenterId: transferScopes.originCostCenterId ?? budgetCostCenterId,
        destinationCostCenterId: transferScopes.destinationCostCenterId,
        validationStatus: scopedCostCenterId ? 'validated' : 'partial',
        validationSource: transferScopes.destinationCostCenterId ? 'description-destino' : budgetCostCenterId ? 'budget-category-cost-center' : 'none',
        sourceEndpoint: '/accounts-statements',
        raw: statement,
      } as Record<string, unknown>;
    })
    .filter((item): item is Record<string, unknown> => item !== null)
    .filter(item => pickNumber(item, ['eventAmount']) > 0);
}

async function ensureNfpgDir() {
  await fs.mkdir(NFPG_BACKUP_DIR, { recursive: true });
}

async function ensureRfaturadaDir() {
  await fs.mkdir(RFATURADA_BACKUP_DIR, { recursive: true });
}

async function ensureRfaturadaCompanyBackupDir() {
  await fs.mkdir(RFATURADA_COMPANY_BACKUP_DIR, { recursive: true });
}

async function ensureCustoRealDir() {
  await fs.mkdir(CUSTO_REAL_BACKUP_DIR, { recursive: true });
}

async function ensureRecebimentoCaixaDir() {
  await fs.mkdir(RECEBIMENTO_CAIXA_BACKUP_DIR, { recursive: true });
}

async function ensureSuprimentosDir() {
  await fs.mkdir(SUPRIMENTOS_BACKUP_DIR, { recursive: true });
}

function escapePurchaseRequestHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildPurchaseRequestPdfHtml(request: Record<string, unknown>) {
  const value = (field: string) => escapePurchaseRequestHtml(request[field]);
  const items = Array.isArray(request.items) ? request.items as Array<Record<string, unknown>> : [];
  const rows = Array.from({ length: Math.max(10, items.length) }, (_, index) => {
    const item = items[index] || {};
    return `<tr><td>${index + 1}</td><td>${escapePurchaseRequestHtml(item.code)}</td><td>${escapePurchaseRequestHtml(item.description)}</td><td>${escapePurchaseRequestHtml(item.specification)}</td><td>${escapePurchaseRequestHtml(item.unit)}</td><td>${escapePurchaseRequestHtml(item.quantity)}</td><td>${escapePurchaseRequestHtml(item.notes)}</td></tr>`;
  }).join('');

  const field = (label: string, name: string) => `<div class="field"><b>${label}:</b><span>${value(name)}</span></div>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;color:#061737;font-family:Arial,sans-serif;font-size:10px}.page{padding:9mm}.header{display:grid;grid-template-columns:1fr 1.7fr 1fr;align-items:center;border-bottom:3px solid #f97316;padding-bottom:8px}.brand{border-right:2px solid #061737;font-size:23px;font-weight:900;font-style:italic}.brand span{color:#65a30d}.brand small{display:block;font-size:9px;font-style:normal;text-align:center;letter-spacing:2px}.title{text-align:center}.title h1{font-size:25px;margin:0}.title h2{font-size:15px;margin:3px 0;color:#f97316}.code{border:1.5px solid #061737;border-radius:5px;padding:7px;line-height:19px;font-weight:bold}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.box{border:1px solid #061737;border-radius:4px;overflow:hidden}.box h3{margin:0;background:#062044;color:white;font-size:10px;padding:5px}.content{padding:5px}.field{display:grid;grid-template-columns:130px 1fr;min-height:18px;border-bottom:1px solid #718096;padding:3px 0}.field:last-child{border:0}.field span{white-space:pre-wrap}table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:fixed}th{background:#062044;color:white;font-size:9px}th,td{border:1px solid #718096;padding:4px;vertical-align:bottom;word-wrap:break-word}th:nth-child(1){width:4%}th:nth-child(2){width:8%}th:nth-child(3){width:31%}th:nth-child(4){width:21%}th:nth-child(5){width:7%}th:nth-child(6){width:11%}th:nth-child(7){width:18%}.signatures{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;margin-top:8px}.signature{border:1px solid #061737;border-radius:4px;padding:7px}.signature h3{font-size:10px;margin:0 0 7px}.signature .field{grid-template-columns:auto 1fr}.footer{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:8px}.footer div{border:1px solid #061737;border-radius:4px;padding:6px}.footer div:last-child{background:#eaf4df}@page{size:A4 landscape;margin:0}
  </style></head><body><main class="page"><header class="header"><div class="brand"><span>➜</span> DINÂMICA<small>EMPREENDIMENTOS</small></div><div class="title"><h1>SOLICITAÇÃO DE COMPRAS</h1><h2>REQUISIÇÃO DE MATERIAL PARA OBRA</h2><div>Materiais, serviços e insumos necessários para execução</div></div><div class="code">Nº SOLICITAÇÃO: ${value('requestNumber')}<br>DATA: ${value('date')}</div></header><section class="grid"><div class="box"><h3>DADOS DA SOLICITAÇÃO</h3><div class="content">${field('SETOR SOLICITANTE', 'department')}${field('RESPONSÁVEL SOLICITANTE', 'requester')}${field('FUNÇÃO / CARGO', 'position')}${field('TELEFONE / CONTATO', 'phone')}${field('FINALIDADE', 'purpose')}</div></div><div class="box"><h3>DESTINO DOS MATERIAIS</h3><div class="content">${field('OBRA / LOCAL DE DESTINO', 'project')}${field('RESPONSÁVEL NA OBRA', 'projectManager')}${field('DATA NECESSÁRIA', 'neededBy')}${field('OBSERVAÇÕES', 'notes')}</div></div></section><table><thead><tr><th>ITEM</th><th>CÓDIGO</th><th>DESCRIÇÃO DO MATERIAL</th><th>ESPECIFICAÇÃO</th><th>UNIDADE</th><th>QUANTIDADE<br>SOLICITADA</th><th>OBSERVAÇÕES</th></tr></thead><tbody>${rows}</tbody></table><section class="signatures"><div class="signature"><h3>SOLICITANTE</h3>${field('NOME', 'requesterName')}${field('ASSINATURA', 'requesterSignature')}${field('DATA', 'requesterDate')}</div><div class="signature"><h3>APROVAÇÃO (GERÊNCIA / DIRETORIA)</h3>${field('NOME', 'approvalName')}${field('ASSINATURA', 'approvalSignature')}${field('DATA', 'approvalDate')}</div><div class="signature"><h3>USO EXCLUSIVO DO ALMOXARIFADO</h3>${field('Nº DA MOVIMENTAÇÃO', 'warehouseMovement')}${field('DATA DA SAÍDA', 'warehouseDate')}${field('RESPONSÁVEL / CONFERENTE', 'warehouseContact')}</div></section><footer class="footer"><div><b>ORIENTAÇÕES:</b><br>• Esta solicitação deve ser aprovada antes da compra.<br>• Anexe cotações e especificações quando aplicável.</div><div><b>CONTROLE DE COMPRAS</b><br>Acompanhe o pedido, recebimento e entrega no canteiro.</div></footer></main></body></html>`;
}

async function createPurchaseRequestPdf(request: Record<string, unknown>) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(buildPurchaseRequestPdfHtml(request), { waitUntil: 'load' });
    return await page.pdf({ format: 'A4', landscape: true, printBackground: true, margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' } });
  } finally {
    await browser.close();
  }
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath: string, data: unknown) {
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function isRateLimitedError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /\b429\b|rate limit/i.test(message);
}

function buildRateLimitedSyncFallback(message: string) {
  const now = new Date();
  const today = toIsoDate(now);

  return {
    ok: false,
    rateLimited: true,
    message,
    endpointUsed: 'cache-only',
    total: 0,
    fetchedInWindow: 0,
    incrementalWindow: {
      startDate: today,
      endDate: today,
    },
    lastSyncAt: now.toISOString(),
    syncError: message,
  };
}

async function removeLegacyBackupSnapshots(folderPath: string, latestFileName: string) {
  const files = await fs.readdir(folderPath);
  const legacyFiles = getLegacyBackupSnapshotFiles(files, latestFileName);

  await Promise.all(
    legacyFiles.map(fileName => fs.unlink(path.resolve(folderPath, fileName)).catch(() => undefined)),
  );
}

function normalizeCollection(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) {
    return payload as Array<Record<string, unknown>>;
  }

  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const source = payload as Record<string, unknown>;
  const candidates = [source.results, source.data, source.items, source.content, source.value];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate as Array<Record<string, unknown>>;
    }
  }

  return [];
}

function buildSiengeBaseUrl(env: SiengeEnv) {
  if (env.baseUrl) {
    return env.baseUrl;
  }

  if (!env.subdomain) {
    throw new Error('SIENGE_SUBDOMAIN/VITE_SIENGE_SUBDOMAIN não configurado.');
  }

  return `https://api.sienge.com.br/${env.subdomain}/public/api/v1`;
}

async function siengePagedRequest(
  env: SiengeEnv,
  resourcePath: string,
  query: Record<string, string | number | boolean | undefined | null> = {},
) {
  const baseUrl = buildSiengeBaseUrl(env);
  if (!env.accessName || !env.token) {
    throw new Error('Credenciais do Sienge não configuradas para o servidor local.');
  }

  const authorization = `Basic ${Buffer.from(`${env.accessName}:${env.token}`).toString('base64')}`;
  const limit = 200;
  let offset = 0;
  const allItems: Array<Record<string, unknown>> = [];

  while (true) {
    const url = new URL(`${baseUrl}${resourcePath.startsWith('/') ? resourcePath : `/${resourcePath}`}`);
    const params = { ...query, limit, offset };

    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'string' && value === '') continue;
      url.searchParams.set(key, String(value));
    }

    const response = await fetch(url, {
      headers: {
        Authorization: authorization,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const raw = await response.text();
      throw new Error(`Sienge API error (${response.status}) em ${resourcePath}: ${raw}`);
    }

    const payload = (await response.json()) as unknown;
    const items = normalizeCollection(payload);
    allItems.push(...items);

    if (items.length < limit || items.length === 0) {
      break;
    }

    offset += limit;
  }

  return allItems;
}

async function fetchPurchaseInvoicesStrict(env: SiengeEnv, startDate: string, endDate: string) {
  const endpointUsed = '/purchase-invoices';
  const items = await siengePagedRequest(env, endpointUsed, { startDate, endDate });
  return {
    endpointUsed,
    items,
  };
}

async function persistNfpgExcel(items: Array<Record<string, unknown>>) {
  const normalized = items.map(item => ({
    billId: item.billId ?? null,
    companyId: item.companyId ?? null,
    supplierId: item.supplierId ?? null,
    documentId: item.documentId ?? null,
    number: item.number ?? null,
    issueDate: item.issueDate ?? null,
    movementDate: item.movementDate ?? null,
    accountingDate: item.accountingDate ?? null,
    itemsTotalAmount: item.itemsTotalAmount ?? null,
    discount: item.discount ?? null,
    freightAmount: item.freightAmount ?? null,
    notes: item.notes ?? null,
    createdAt: item.createdAt ?? null,
    modifiedAt: item.modifiedAt ?? null,
  }));

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(normalized);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'NFpg');

  const latestFile = path.resolve(NFPG_BACKUP_DIR, 'NFpg.xlsx');
  XLSX.writeFile(workbook, latestFile);
  await removeLegacyBackupSnapshots(NFPG_BACKUP_DIR, 'NFpg.xlsx');
}

async function fetchBankMovementsStrict(env: SiengeEnv, startDate: string, endDate: string, onlyBankMovements = false) {
  const candidates = onlyBankMovements ? [
    {
      path: '/accounts-statements',
      query: {
        startDate,
        endDate,
      },
    },
    {
      path: '/bank-movements',
      query: {
        startDate,
        endDate,
      },
    },
  ] as const : [
    {
      path: '/subsystems/financeiro/contas-a-receber/parcelas',
      query: {
        startDate,
        endDate,
        selectionType: 'I',
        originsIds: 'CR',
      },
    },
    {
      path: '/accounts-receivable/installments',
      query: {
        startDate,
        endDate,
        selectionType: 'I',
        originsIds: 'CR',
      },
    },
    {
      path: '/accounts-statements',
      query: {
        startDate,
        endDate,
      },
    },
  ] as const;

  const pickNumeric = (source: Record<string, unknown>, keys: string[]) => {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string') {
        const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
        const parsed = Number(normalized);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
    }

    return 0;
  };

  const normalizeReceivableRecord = (
    record: Record<string, unknown>,
    candidatePath: string,
    query: Record<string, string>,
    companyOverride?: { id: number; name: string },
  ) => {
    const receipts = Array.isArray(record.receipts) ? (record.receipts as Array<Record<string, unknown>>) : [];
    const receiptsGross = receipts.reduce((sum, receipt) => {
      return sum + Math.abs(pickNumeric(receipt, ['grossAmount', 'amount', 'value', 'originalAmount']));
    }, 0);
    const receiptsNet = receipts.reduce((sum, receipt) => {
      return sum + Math.abs(pickNumeric(receipt, ['netAmount', 'netValue']));
    }, 0);

    const sumReceiptTax = (keys: string[]) => receipts
      .reduce((sum, receipt) => sum + Math.abs(pickNumeric(receipt, keys)), 0);

    const netValue = receiptsNet > 0
      ? receiptsNet
      : Math.abs(pickNumeric(record, ['netValue', 'netAmount']));

    const value = receiptsGross > 0
      ? receiptsGross
      : pickNumeric(record, [
        'originalAmount',
        'grossAmount',
        'value',
        'amount',
        'totalAmount',
        'netAmount',
        'expectedAmount',
        'openAmount',
        'remainingAmount',
        'outstandingAmount',
      ]);

    const querySelectionType = 'selectionType' in query ? query.selectionType : null;
    const queryOriginsIds = 'originsIds' in query ? query.originsIds : null;
    const company = (record.company as Record<string, unknown> | undefined) || undefined;

    return {
      id: record.id ?? null,
      companyId: record.companyId ?? company?.id ?? companyOverride?.id ?? null,
      companyName: record.companyName ?? company?.name ?? company?.tradeName ?? companyOverride?.name ?? null,
      accountNumber: record.accountNumber ?? null,
      accountName: record.accountName ?? null,
      buildingId: record.buildingId ?? record.costCenterId ?? record.costCentersId ?? null,
      costCenterId: record.costCenterId ?? record.costCentersId ?? null,
      date: record.issueDate ?? record.emissionDate ?? record.invoiceDate ?? record.documentIssueDate ?? record.date ?? record.accountingDate ?? null,
      documentNumber: record.documentNumber ?? record.billId ?? record.installmentId ?? null,
      description: record.description ?? record.history ?? record.notes ?? record.statementTypeNotes ?? null,
      type: record.selectionType ?? record.type ?? record.statementType ?? 'I',
      value,
      netValue: netValue > 0 ? netValue : null,
      netAmount: netValue > 0 ? netValue : null,
      ir: Math.abs(pickNumeric(record, ['ir'])) || sumReceiptTax(['ir']),
      pis: Math.abs(pickNumeric(record, ['pis'])) || sumReceiptTax(['pis']),
      inss: Math.abs(pickNumeric(record, ['inss'])) || sumReceiptTax(['inss']),
      csll: Math.abs(pickNumeric(record, ['csll'])) || sumReceiptTax(['csll']),
      iss: Math.abs(pickNumeric(record, ['iss'])) || sumReceiptTax(['iss']),
      cofins: Math.abs(pickNumeric(record, ['cofins'])) || sumReceiptTax(['cofins']),
      csrf: Math.abs(pickNumeric(record, ['csrf'])) || sumReceiptTax(['csrf']),
      createdAt: record.createdAt ?? null,
      modifiedAt: record.modifiedAt ?? null,
      sourceEndpoint: candidatePath,
      selectionType: record.selectionType ?? querySelectionType,
      originsIds: record.originsIds ?? record.originsId ?? record.originId ?? queryOriginsIds,
      installmentId: record.installmentId ?? null,
      billId: record.billId ?? null,
    } as Record<string, unknown>;
  };

  const normalizeDirectMovement = (movement: Record<string, unknown>) => {
    const value = pickNumeric(movement, [
      'value',
      'amount',
      'totalAmount',
      'netAmount',
      'expectedAmount',
      'openAmount',
      'remainingAmount',
      'outstandingAmount',
      'paidAmount',
      'settlementValue',
      'bankMovementValue',
    ]);
    const company = (movement.company as Record<string, unknown> | undefined) || undefined;
    const document = (movement.document as Record<string, unknown> | undefined) || undefined;

    return {
      id: movement.id ?? movement.movementId ?? movement.bankMovementId ?? null,
      companyId: movement.companyId ?? company?.id ?? null,
      buildingId: movement.buildingId ?? movement.costCenterId ?? movement.costCentersId ?? null,
      costCenterId: movement.costCenterId ?? movement.costCentersId ?? null,
      accountNumber: movement.accountNumber ?? movement.bankAccountNumber ?? null,
      accountName: movement.accountName ?? movement.bankAccountName ?? null,
      date:
        movement.issueDate ??
        movement.emissionDate ??
        movement.invoiceDate ??
        movement.documentIssueDate ??
        movement.bankMovementDate ??
        movement.paymentDate ??
        movement.settlementDate ??
        movement.date ??
        movement.movementDate ??
        movement.accountingDate ??
        null,
      documentNumber: movement.documentNumber ?? movement.billId ?? movement.installmentId ?? document?.number ?? movement.installmentNumber ?? null,
      description: movement.description ?? movement.history ?? movement.notes ?? 'Receita operacional por emissão',
      type: movement.selectionType ?? movement.type ?? movement.movementType ?? movement.entryType ?? 'I',
      value,
      netValue: Math.abs(pickNumeric(movement, ['netValue', 'netAmount'])) || null,
      netAmount: Math.abs(pickNumeric(movement, ['netAmount', 'netValue'])) || null,
      ir: Math.abs(pickNumeric(movement, ['ir'])) || null,
      pis: Math.abs(pickNumeric(movement, ['pis'])) || null,
      inss: Math.abs(pickNumeric(movement, ['inss'])) || null,
      csll: Math.abs(pickNumeric(movement, ['csll'])) || null,
      iss: Math.abs(pickNumeric(movement, ['iss'])) || null,
      cofins: Math.abs(pickNumeric(movement, ['cofins'])) || null,
      csrf: Math.abs(pickNumeric(movement, ['csrf'])) || null,
      createdAt: movement.createdAt ?? null,
      modifiedAt: movement.modifiedAt ?? null,
      sourceEndpoint: 'contas-a-receber',
      selectionType: movement.selectionType ?? null,
      originsIds: movement.originsIds ?? movement.originsId ?? movement.originId ?? null,
      installmentId: movement.installmentId ?? null,
      billId: movement.billId ?? null,
    } as Record<string, unknown>;
  };

  const normalizeInstallmentMovements = (installments: Array<Record<string, unknown>>) => {
    const normalized: Array<Record<string, unknown>> = [];

    for (const installment of installments) {
      const nested = [
        installment.bankMovements,
        installment.bankMovement,
        installment.movimentacoesBancarias,
        installment.movements,
        installment.liquidacoes,
        installment.baixas,
      ];

      const rawMovements = nested.find(entry => Array.isArray(entry));
      const movements = Array.isArray(rawMovements) ? (rawMovements as Array<Record<string, unknown>>) : [];
      if (movements.length === 0) {
        continue;
      }

      for (const movement of movements) {
        const value = pickNumeric(movement, ['bankMovementValue', 'settlementValue', 'paidAmount', 'amount', 'value']);
        const document = (movement.document as Record<string, unknown> | undefined) || undefined;

        normalized.push({
          id:
            movement.id ??
            movement.movementId ??
            movement.bankMovementId ??
            `${installment.id ?? installment.installmentId ?? installment.number ?? 'installment'}-${movement.date ?? movement.bankMovementDate ?? movement.settlementDate ?? movement.paymentDate ?? movement.createdAt ?? 'movement'}-${value}`,
          companyId: movement.companyId ?? installment.companyId ?? null,
          accountNumber: movement.accountNumber ?? movement.bankAccountNumber ?? installment.accountNumber ?? null,
          accountName: movement.accountName ?? movement.bankAccountName ?? installment.accountName ?? null,
          date:
            movement.bankMovementDate ??
            movement.paymentDate ??
            movement.settlementDate ??
            movement.date ??
            movement.movementDate ??
            movement.accountingDate ??
            installment.paymentDate ??
            installment.settlementDate ??
            installment.dueDate ??
            null,
          documentNumber:
            movement.documentNumber ??
            document?.number ??
            installment.documentNumber ??
            installment.number ??
            installment.installmentNumber ??
            null,
          description:
            movement.description ??
            movement.history ??
            movement.notes ??
            installment.description ??
            installment.notes ??
            'Liquidação contas a receber',
          type: movement.type ?? movement.movementType ?? movement.entryType ?? installment.type ?? 'ENTRADA',
          value,
          netValue: Math.abs(pickNumeric(movement, ['netValue', 'netAmount'])) || Math.abs(pickNumeric(installment, ['netValue', 'netAmount'])) || null,
          netAmount: Math.abs(pickNumeric(movement, ['netAmount', 'netValue'])) || Math.abs(pickNumeric(installment, ['netAmount', 'netValue'])) || null,
          ir: Math.abs(pickNumeric(movement, ['ir'])) || Math.abs(pickNumeric(installment, ['ir'])) || null,
          pis: Math.abs(pickNumeric(movement, ['pis'])) || Math.abs(pickNumeric(installment, ['pis'])) || null,
          inss: Math.abs(pickNumeric(movement, ['inss'])) || Math.abs(pickNumeric(installment, ['inss'])) || null,
          csll: Math.abs(pickNumeric(movement, ['csll'])) || Math.abs(pickNumeric(installment, ['csll'])) || null,
          iss: Math.abs(pickNumeric(movement, ['iss'])) || Math.abs(pickNumeric(installment, ['iss'])) || null,
          cofins: Math.abs(pickNumeric(movement, ['cofins'])) || Math.abs(pickNumeric(installment, ['cofins'])) || null,
          csrf: Math.abs(pickNumeric(movement, ['csrf'])) || Math.abs(pickNumeric(installment, ['csrf'])) || null,
          createdAt: movement.createdAt ?? installment.createdAt ?? null,
          modifiedAt: movement.modifiedAt ?? installment.modifiedAt ?? null,
          receivableId: installment.id ?? installment.installmentId ?? null,
          sourceEndpoint: '/subsystems/financeiro/contas-a-receber/parcelas',
        });
      }
    }

    return normalized;
  };

  try {
    const companies = await siengePagedRequest(env, '/companies', { onlyActive: true }).catch(() => []);
    const companyCandidates = candidates;
    const mergedByCompany = new Map<string, Record<string, unknown>>();
    const companyQueryLog: Array<Record<string, unknown>> = [];

    for (const companyRecord of companies as Array<Record<string, unknown>>) {
      const companyId = Number(companyRecord.id);
      if (!Number.isFinite(companyId)) {
        continue;
      }

      const companyName = String(companyRecord.tradeName || companyRecord.name || `Empresa ${companyId}`);

      for (const candidate of companyCandidates) {
        try {
          const query = {
            ...candidate.query,
            companyId: String(companyId),
          };
          const payloadItems = await siengePagedRequest(env, candidate.path, query);
          const normalizedItems = payloadItems
            .map(item => {
              const normalized = normalizeReceivableRecord(item as Record<string, unknown>, candidate.path, query, {
                id: companyId,
                name: companyName,
              });

              if (candidate.path !== '/accounts-statements') {
                return normalized;
              }

              const typeTag = String(normalized.type ?? '').toUpperCase();
              const descriptionTag = String(normalized.description ?? '').toUpperCase();
              const isInflow = /(INCOME|CREDIT|CR[ÉE]DITO|ENTRADA|RECEITA)/.test(typeTag) || pickNumeric(normalized, ['value']) > 0;
              const isTransferLike = /(TRANSFER|SALDO\s*INICIAL|APLICA|RESGATE|ESTORNO)/.test(descriptionTag);

              if (!isInflow || isTransferLike) {
                return null;
              }

              return {
                ...normalized,
                selectionType: 'I',
                originsIds: 'CR',
              };
            })
            .filter((item): item is Record<string, unknown> => item !== null);

          for (const item of normalizedItems) {
            mergedByCompany.set(getMovementKey(item), item);
          }

          companyQueryLog.push({ companyId, companyName, path: candidate.path, total: normalizedItems.length });
          break;
        } catch {
          // tenta o próximo endpoint candidato para a mesma empresa
        }
      }
    }

    if (mergedByCompany.size > 0) {
      return {
        endpointUsed: '/subsystems/financeiro/contas-a-receber/parcelas [companyId]',
        queryUsed: {
          startDate,
          endDate,
          selectionType: 'I',
          originsIds: 'CR',
          mode: 'company-scoped',
        },
        items: [...mergedByCompany.values()].sort((a, b) => getMovementDate(b).localeCompare(getMovementDate(a))),
        companyQueryLog,
      };
    }
  } catch {
    // fallback para o comportamento anterior
  }

  let lastError: unknown = null;

  for (const candidate of candidates) {
    try {
      const payloadItems = await siengePagedRequest(env, candidate.path, candidate.query);
      const items = payloadItems.map(statement => {
        const record = statement as Record<string, unknown>;
        const normalized = normalizeReceivableRecord(record, candidate.path, candidate.query);

        if (candidate.path !== '/accounts-statements') {
          return normalized;
        }

        const typeTag = String(normalized.type ?? '').toUpperCase();
        const descriptionTag = String(normalized.description ?? '').toUpperCase();
        const isInflow = /(INCOME|CREDIT|CR[ÉE]DITO|ENTRADA|RECEITA)/.test(typeTag) || pickNumeric(normalized, ['value']) > 0;
        const isTransferLike = /(TRANSFER|SALDO\s*INICIAL|APLICA|RESGATE|ESTORNO)/.test(descriptionTag);

        if (!isInflow || isTransferLike) {
          return null;
        }

        return {
          ...normalized,
          // Mantem trilha de compatibilidade de filtro quando o tenant nao expoe contas-a-receber.
          selectionType: 'I',
          originsIds: 'CR',
        };
      }).filter((item): item is Record<string, unknown> => item !== null);

      return {
        endpointUsed: candidate.path,
        queryUsed: candidate.query,
        items,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Falha ao consultar contas a receber operacional no Sienge.');
}

async function persistRfaturadaExcel(items: Array<Record<string, unknown>>) {
  const normalized = items.map(item => ({
    id: item.id ?? null,
    companyId: item.companyId ?? null,
    companyName: item.companyName ?? null,
    buildingId: item.buildingId ?? null,
    costCenterId: item.costCenterId ?? null,
    accountNumber: item.accountNumber ?? null,
    accountName: item.accountName ?? null,
    date: item.date ?? item.movementDate ?? item.accountingDate ?? null,
    issueDate: item.issueDate ?? null,
    emissionDate: item.emissionDate ?? null,
    invoiceDate: item.invoiceDate ?? null,
    documentIssueDate: item.documentIssueDate ?? null,
    documentNumber: item.documentNumber ?? null,
    description: item.description ?? item.history ?? item.notes ?? null,
    type: item.type ?? item.movementType ?? item.entryType ?? null,
    value: item.value ?? item.amount ?? null,
    totalAmount: item.totalAmount ?? null,
    expectedAmount: item.expectedAmount ?? null,
    openAmount: item.openAmount ?? null,
    remainingAmount: item.remainingAmount ?? null,
    outstandingAmount: item.outstandingAmount ?? null,
    selectionType: item.selectionType ?? null,
    originsIds: item.originsIds ?? null,
    installmentId: item.installmentId ?? null,
    billId: item.billId ?? null,
    createdAt: item.createdAt ?? null,
    modifiedAt: item.modifiedAt ?? null,
  }));

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(normalized);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rfaturada');

  const latestFile = path.resolve(RFATURADA_BACKUP_DIR, 'Rfaturada.xlsx');
  XLSX.writeFile(workbook, latestFile);
  await removeLegacyBackupSnapshots(RFATURADA_BACKUP_DIR, 'Rfaturada.xlsx');
}

function normalizeReceitaOperacionalBackupRow(item: Record<string, unknown>) {
  const asNumber = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim() !== '') {
      const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  };

  return {
    id: item.id ?? null,
    companyId: asNumber(item.companyId),
    companyName: item.companyName ?? null,
    buildingId: asNumber(item.buildingId),
    costCenterId: asNumber(item.costCenterId),
    date: item.date ?? item['Data Emissão'] ?? null,
    documentNumber: item.documentNumber ?? item['Documento (NF-e)'] ?? null,
    description: item.description ?? item.Cliente ?? null,
    type: item.type ?? 'Income',
    value: asNumber(item.value ?? item['Valor Bruto (R$)']),
    selectionType: item.selectionType ?? 'I',
    originsIds: item.originsIds ?? 'CR',
    sourceEndpoint: item.sourceEndpoint ?? 'receita-operacional-backup',
    title: item.title ?? item['Título'] ?? null,
    ir: asNumber(item.ir ?? item['IR (R$)']),
    pis: asNumber(item.pis ?? item['PIS (R$)']),
    inss: asNumber(item.inss ?? item['INSS (R$)']),
    csll: asNumber(item.csll ?? item['CSLL (R$)']),
    iss: asNumber(item.iss ?? item['ISS (R$)']),
    cofins: asNumber(item.cofins ?? item['COFINS (R$)']),
    csrf: asNumber(item.csrf ?? item['CSRF (R$)']),
    netValue: asNumber(item.netValue ?? item['Total Líquido (R$)']),
    costCenterLabel: item.costCenterLabel ?? item['Centro de Custo'] ?? null,
  } as Record<string, unknown>;
}

function getReceitaOperacionalBackupKey(item: Record<string, unknown>) {
  return [
    item.companyId ?? '-',
    item.date ?? '-',
    item.documentNumber ?? '-',
    item.description ?? '-',
    item.value ?? '-',
  ].join(':');
}

async function loadReceitaOperacionalBackupItems() {
  await ensureRfaturadaCompanyBackupDir();
  const files = await fs.readdir(RFATURADA_COMPANY_BACKUP_DIR).catch(() => []);
  const xlsxFiles = files.filter(fileName => /^Receitas Operacionais - .+\.xlsx$/i.test(fileName));
  const allItems: Array<Record<string, unknown>> = [];

  for (const fileName of xlsxFiles) {
    const filePath = path.resolve(RFATURADA_COMPANY_BACKUP_DIR, fileName);
    const workbook = XLSX.readFile(filePath);
    const filtroRows = workbook.Sheets.Filtro
      ? XLSX.utils.sheet_to_json<Array<unknown>>(workbook.Sheets.Filtro, { header: 1, defval: null })
      : [];
    const empresaFromFiltro = filtroRows.find(row => Array.isArray(row) && row[0] === 'Empresa')?.[1] ?? null;
    const sheetName = workbook.SheetNames.includes('Receitas Operacionais')
      ? 'Receitas Operacionais'
      : workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], { defval: null });

    for (const row of rows) {
      const normalized = normalizeReceitaOperacionalBackupRow({
        ...row,
        companyName: row.companyName ?? empresaFromFiltro ?? row['Cliente'] ?? null,
      });

      if (!normalized.date || normalized.value == null) {
        continue;
      }

      allItems.push(normalized);
    }
  }

  return allItems;
}

async function persistRfaturadaCompanyExcels(items: Array<Record<string, unknown>>) {
  await ensureRfaturadaCompanyBackupDir();

  const grouped = new Map<string, Array<Record<string, unknown>>>();
  for (const item of items) {
    const companyId = item.companyId != null ? String(item.companyId) : 'sem-id';
    const companyName = String(item.companyName ?? `Empresa ${companyId}`);
    const key = `${companyId}::${companyName}`;
    const current = grouped.get(key) || [];
    current.push(item);
    grouped.set(key, current);
  }

  await Promise.all([...grouped.entries()].map(async ([key, companyItems]) => {
    const [, companyName] = key.split('::');
    const fileName = `Receitas Operacionais - ${sanitizeBackupFileName(companyName)}.xlsx`;
    const filePath = path.resolve(RFATURADA_COMPANY_BACKUP_DIR, fileName);
    const existingRows = await fs.access(filePath)
      .then(() => {
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames.includes('Receitas Operacionais')
          ? 'Receitas Operacionais'
          : workbook.SheetNames[0];
        return XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], { defval: null })
          .map(row => normalizeReceitaOperacionalBackupRow(row))
          .filter(row => row.date && row.value != null);
      })
      .catch(() => [] as Array<Record<string, unknown>>);

    const merged = new Map<string, Record<string, unknown>>();
    for (const row of existingRows) {
      merged.set(getReceitaOperacionalBackupKey(row), row);
    }
    for (const row of companyItems.map(item => normalizeReceitaOperacionalBackupRow(item))) {
      merged.set(getReceitaOperacionalBackupKey(row), row);
    }

    const mergedRows = [...merged.values()].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
    const workbook = XLSX.utils.book_new();
    const filtroSheet = XLSX.utils.aoa_to_sheet([
      ['Campo', 'Valor'],
      ['Relatório', 'Receitas Operacionais'],
      ['Empresa', companyName],
      ['Período inicial', NFPG_MIN_DATE],
      ['Período final', NFPG_MAX_DATE],
      ['selectionType', 'I'],
      ['originsIds', 'CR'],
      ['Tela Sienge', 'Financeiro > Contas a Receber > Relatórios > Contas a Receber'],
      ['Endpoint', '/subsystems/financeiro/contas-a-receber/parcelas?selectionType=I&originsIds=CR&companyId={empresa}'],
      ['Total registros', mergedRows.length],
      ['Total valor', mergedRows.reduce((sum, item) => sum + Number(item.value ?? item.amount ?? 0), 0)],
    ]);
    const dadosSheet = XLSX.utils.json_to_sheet(mergedRows.map(item => ({
      id: item.id ?? null,
      companyId: item.companyId ?? null,
      companyName: item.companyName ?? null,
      buildingId: item.buildingId ?? null,
      costCenterId: item.costCenterId ?? null,
      costCenterLabel: item.costCenterLabel ?? null,
      date: item.date ?? null,
      documentNumber: item.documentNumber ?? null,
      title: item.title ?? null,
      description: item.description ?? null,
      type: item.type ?? null,
      value: item.value ?? item.amount ?? null,
      netValue: item.netValue ?? null,
      ir: item.ir ?? null,
      pis: item.pis ?? null,
      inss: item.inss ?? null,
      csll: item.csll ?? null,
      iss: item.iss ?? null,
      cofins: item.cofins ?? null,
      csrf: item.csrf ?? null,
      selectionType: item.selectionType ?? null,
      originsIds: item.originsIds ?? null,
      sourceEndpoint: item.sourceEndpoint ?? null,
    })));
    XLSX.utils.book_append_sheet(workbook, filtroSheet, 'Filtro');
    XLSX.utils.book_append_sheet(workbook, dadosSheet, 'Receitas Operacionais');
    XLSX.writeFile(workbook, filePath);
  }));
}

async function fetchCustoRealStrict(env: SiengeEnv, startDate: string, endDate: string) {
  const candidate = {
    path: '/accounts-statements',
    query: { startDate, endDate },
    source: 'statements' as const,
  };

  const payloadItems = await siengePagedRequest(env, candidate.path, candidate.query);
  const items = normalizeCustoRealStatements(payloadItems);
  return {
    endpointUsed: candidate.path,
    queryUsed: candidate.query,
    items,
  };
}

async function persistCustoRealExcel(items: Array<Record<string, unknown>>) {
  const normalized = items.map(item => ({
    id: item.id ?? null,
    eventDate: item.eventDate ?? item.date ?? item.paymentDate ?? item.dueDate ?? null,
    eventType: item.eventType ?? null,
    category: item.category ?? null,
    companyId: item.companyId ?? null,
    buildingId: item.buildingId ?? null,
    costCenterId: item.costCenterId ?? null,
    documentNumber: item.documentNumber ?? null,
    documentType: item.documentType ?? null,
    description: item.description ?? null,
    eventAmount: item.eventAmount ?? item.amount ?? item.value ?? null,
    nominalAmount: item.nominalAmount ?? null,
    paidAmount: item.paidAmount ?? null,
    dueDate: item.dueDate ?? null,
    paymentDate: item.paymentDate ?? null,
    sourceEndpoint: item.sourceEndpoint ?? null,
  }));

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(normalized);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'CustoReal');

  const latestFile = path.resolve(CUSTO_REAL_BACKUP_DIR, 'CustoReal.xlsx');
  XLSX.writeFile(workbook, latestFile);
  await removeLegacyBackupSnapshots(CUSTO_REAL_BACKUP_DIR, 'CustoReal.xlsx');
}

async function syncCustoReal(env: SiengeEnv) {
  await ensureCustoRealDir();
  const cache = await readJsonFile<{ items: Array<Record<string, unknown>> }>(CUSTO_REAL_CACHE_FILE, { items: [] });
  const state = await readJsonFile<{ lastSyncAt?: string }>(CUSTO_REAL_STATE_FILE, {});
  const window = buildBackupSyncWindow({
    hasCache: Array.isArray(cache.items) && cache.items.length > 0,
    minDate: NFPG_MIN_DATE,
    maxDate: NFPG_MAX_DATE,
    days: 2,
  });
  const { startDate, endDate } = window;

  const fetched = await fetchBankMovementsStrict(env, startDate, endDate, true);
  const endpointUsed = fetched.endpointUsed;
  const queryUsed = fetched.queryUsed;
  
  let freshItems = fetched.items || [];
  freshItems = freshItems.filter(i => {
    const tag = String(i.type || i.movementType || i.entryType || '').toUpperCase();
    if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|RECEBIMENTO|INCOME)/.test(tag)) return false;
    if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|PAGAMENTO|PAGTO|EXPENSE)/.test(tag)) return true;
    return (Number(i.amount ?? i.value ?? i.eventAmount ?? 0) < 0) || (Number(i.paymentAmount ?? 0) > 0 && tag === 'PAGAMENTO');
  });
  
  freshItems = freshItems.map(i => ({
    ...i,
    eventType: 'DESEMBOLSO_REAL',
  }));

  const merged = new Map<string, Record<string, unknown>>();
  for (const item of cache.items || []) {
    merged.set(getCustoRealKey(item), item);
  }
  for (const item of freshItems) {
    merged.set(getCustoRealKey(item), item);
  }

  const mergedItems = [...merged.values()]
    .filter(item => {
      const eventDate = getCustoRealDate(item);
      return eventDate >= NFPG_MIN_DATE && eventDate <= NFPG_MAX_DATE;
    })
    .sort((a, b) => getCustoRealDate(b).localeCompare(getCustoRealDate(a)));

  await writeJsonFile(CUSTO_REAL_CACHE_FILE, {
    generatedAt: new Date().toISOString(),
    endpointUsed,
    queryUsed,
    syncError: null,
    range: { startDate: NFPG_MIN_DATE, endDate: NFPG_MAX_DATE },
    total: mergedItems.length,
    items: mergedItems,
  });

  await writeJsonFile(CUSTO_REAL_STATE_FILE, {
    lastSyncAt: new Date().toISOString(),
    previousSyncAt: state.lastSyncAt || null,
    incrementalWindow: { startDate, endDate },
    endpointUsed,
    queryUsed,
    syncError: null,
    total: mergedItems.length,
  });

  await persistCustoRealExcel(mergedItems);

  return {
    endpointUsed,
    total: mergedItems.length,
    fetchedInWindow: freshItems.length,
    incrementalWindow: { startDate, endDate },
    lastSyncAt: new Date().toISOString(),
    syncError: null,
  };
}

async function syncRfaturada(env: SiengeEnv) {
  await ensureRfaturadaDir();
  const cache = await readJsonFile<{ items: Array<Record<string, unknown>> }>(RFATURADA_CACHE_FILE, { items: [] });
  const state = await readJsonFile<{ lastSyncAt?: string; schemaVersion?: number }>(RFATURADA_STATE_FILE, {});
  const requiresFullBackfill = state.schemaVersion !== RFATURADA_CACHE_SCHEMA_VERSION;
  const window = buildBackupSyncWindow({
    hasCache: !requiresFullBackfill && Array.isArray(cache.items) && cache.items.length > 0,
    minDate: NFPG_MIN_DATE,
    maxDate: NFPG_MAX_DATE,
    days: 2,
  });
  const { startDate, endDate } = window;

  const fetched = await fetchBankMovementsStrict(env, startDate, endDate);
  const endpointUsed = fetched.endpointUsed;
  const queryUsed = fetched.queryUsed;
  const freshItems: Array<Record<string, unknown>> = fetched.items;

  const merged = new Map<string, Record<string, unknown>>();
  if (!requiresFullBackfill) {
    for (const item of cache.items || []) {
      merged.set(getMovementKey(item), item);
    }
  }
  for (const item of freshItems) {
    merged.set(getMovementKey(item), item);
  }

  const mergedItems = [...merged.values()]
    .filter(item => {
      const movementDate = getMovementDate(item);
      return movementDate >= NFPG_MIN_DATE && movementDate <= NFPG_MAX_DATE;
    })
    .sort((a, b) => getMovementDate(b).localeCompare(getMovementDate(a)));

  await writeJsonFile(RFATURADA_CACHE_FILE, {
    schemaVersion: RFATURADA_CACHE_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    endpointUsed,
    queryUsed,
    syncError: null,
    range: { startDate: NFPG_MIN_DATE, endDate },
    total: mergedItems.length,
    items: mergedItems,
  });

  await writeJsonFile(RFATURADA_STATE_FILE, {
    schemaVersion: RFATURADA_CACHE_SCHEMA_VERSION,
    lastSyncAt: new Date().toISOString(),
    previousSyncAt: state.lastSyncAt || null,
    incrementalWindow: { startDate, endDate },
    endpointUsed,
    queryUsed,
    syncError: null,
    total: mergedItems.length,
  });

  await persistRfaturadaExcel(mergedItems);
  await persistRfaturadaCompanyExcels(freshItems);

  return {
    endpointUsed,
    queryUsed,
    total: mergedItems.length,
    fetchedInWindow: freshItems.length,
    incrementalWindow: { startDate, endDate },
    lastSyncAt: new Date().toISOString(),
    syncError: null,
  };
}

async function syncNfpg(env: SiengeEnv) {
  await ensureNfpgDir();
  const cache = await readJsonFile<{ items: Array<Record<string, unknown>> }>(NFPG_CACHE_FILE, { items: [] });
  const state = await readJsonFile<{ lastSyncAt?: string }>(NFPG_STATE_FILE, {});
  const window = buildBackupSyncWindow({
    hasCache: Array.isArray(cache.items) && cache.items.length > 0,
    minDate: NFPG_MIN_DATE,
    maxDate: NFPG_MAX_DATE,
    days: 2,
  });
  const { startDate, endDate } = window;

  const { endpointUsed, items: freshItems } = await fetchPurchaseInvoicesStrict(env, startDate, endDate);

  const merged = new Map<string, Record<string, unknown>>();
  for (const item of cache.items || []) {
    merged.set(getInvoiceKey(item), item);
  }
  for (const item of freshItems) {
    merged.set(getInvoiceKey(item), item);
  }

  const mergedItems = [...merged.values()]
    .filter(item => {
      const invoiceDate = getInvoiceDate(item);
      return invoiceDate >= NFPG_MIN_DATE && invoiceDate <= NFPG_MAX_DATE;
    })
    .sort((a, b) => getInvoiceDate(b).localeCompare(getInvoiceDate(a)));

  await writeJsonFile(NFPG_CACHE_FILE, {
    generatedAt: new Date().toISOString(),
    endpointUsed,
    range: { startDate: NFPG_MIN_DATE, endDate },
    total: mergedItems.length,
    items: mergedItems,
  });

  await writeJsonFile(NFPG_STATE_FILE, {
    lastSyncAt: new Date().toISOString(),
    previousSyncAt: state.lastSyncAt || null,
    incrementalWindow: { startDate, endDate },
    endpointUsed,
    total: mergedItems.length,
  });

  await persistNfpgExcel(mergedItems);

  return {
    endpointUsed,
    total: mergedItems.length,
    fetchedInWindow: freshItems.length,
    incrementalWindow: { startDate, endDate },
    lastSyncAt: new Date().toISOString(),
  };
}

async function syncRecebimentoCaixa(env: SiengeEnv) {
  await ensureRecebimentoCaixaDir();
  const cache = await readJsonFile<{ items: Array<Record<string, unknown>> }>(RECEBIMENTO_CAIXA_CACHE_FILE, { items: [] });
  const state = await readJsonFile<{ lastSyncAt?: string }>(RECEBIMENTO_CAIXA_STATE_FILE, {});
  const window = buildBackupSyncWindow({
    hasCache: Array.isArray(cache.items) && cache.items.length > 0,
    minDate: NFPG_MIN_DATE,
    maxDate: NFPG_MAX_DATE,
    days: 2,
  });
  const { startDate, endDate } = window;

  const fetched = await fetchBankMovementsStrict(env, startDate, endDate, true);
  const endpointUsed = fetched.endpointUsed;
  const queryUsed = fetched.queryUsed;
  
  let freshItems = fetched.items || [];
  freshItems = freshItems.filter(i => {
    const tag = String(i.type || i.movementType || i.entryType || '').toUpperCase();
    if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|PAGAMENTO|PAGTO|EXPENSE)/.test(tag)) return false;
    if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|RECEBIMENTO|INCOME)/.test(tag)) return true;
    return (Number(i.amount ?? i.value ?? i.eventAmount ?? 0) > 0);
  });
  
  freshItems = freshItems.map(i => ({
    ...i,
    eventType: 'RECEBIMENTO_REAL',
  }));

  const merged = new Map<string, Record<string, unknown>>();
  for (const item of cache.items || []) {
    merged.set(getMovementKey(item), item);
  }
  for (const item of freshItems) {
    merged.set(getMovementKey(item), item);
  }

  const mergedItems = [...merged.values()]
    .filter(item => {
      const eventDate = getMovementDate(item);
      return eventDate >= NFPG_MIN_DATE && eventDate <= NFPG_MAX_DATE;
    })
    .sort((a, b) => getMovementDate(b).localeCompare(getMovementDate(a)));

  await writeJsonFile(RECEBIMENTO_CAIXA_CACHE_FILE, {
    generatedAt: new Date().toISOString(),
    endpointUsed,
    queryUsed,
    syncError: null,
    range: { startDate: NFPG_MIN_DATE, endDate: NFPG_MAX_DATE },
    total: mergedItems.length,
    items: mergedItems,
  });

  await writeJsonFile(RECEBIMENTO_CAIXA_STATE_FILE, {
    lastSyncAt: new Date().toISOString(),
    previousSyncAt: state.lastSyncAt || null,
    incrementalWindow: { startDate, endDate },
    endpointUsed,
    queryUsed,
    syncError: null,
    total: mergedItems.length,
  });

  return {
    endpointUsed,
    total: mergedItems.length,
    fetchedInWindow: freshItems.length,
    incrementalWindow: { startDate, endDate },
    lastSyncAt: new Date().toISOString(),
  };
}

async function readRequestBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function createNfpgPlugin(env: SiengeEnv): Plugin {
  return {
    name: 'nfpg-local-backup-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url) {
          next();
          return;
        }

        const url = new URL(req.url, 'http://internal.local');

        if (url.pathname === '/api/suprimentos/solicitacoes-compra' && req.method === 'POST') {
          try {
            const request = await readRequestBody(req);
            const requestNumber = String(request.requestNumber || '').trim();
            if (!requestNumber) {
              res.statusCode = 400;
              res.end(JSON.stringify({ message: 'Informe o número da solicitação.' }));
              return;
            }
            await ensureSuprimentosDir();
            const safeNumber = requestNumber.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
            const fileName = `solicitacao-compra-${safeNumber}.json`;
            const pdfFileName = `solicitacao-compra-${safeNumber}.pdf`;
            const pdf = await createPurchaseRequestPdf(request);
            await fs.writeFile(path.resolve(SUPRIMENTOS_BACKUP_DIR, pdfFileName), pdf);
            await writeJsonFile(path.resolve(SUPRIMENTOS_BACKUP_DIR, fileName), {
              ...request,
              savedAt: new Date().toISOString(),
              fileName,
              pdfFileName,
            });
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, fileName, pdfFileName }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao salvar a solicitação de compra.' }));
            return;
          }
        }

        if (url.pathname === '/api/suprimentos/solicitacoes-compra' && req.method === 'GET') {
          try {
            await ensureSuprimentosDir();
            const files = await fs.readdir(SUPRIMENTOS_BACKUP_DIR);
            const items = await Promise.all(files
              .filter(fileName => /^solicitacao-compra-.+\.json$/i.test(fileName))
              .map(async fileName => {
                const item = await readJsonFile<Record<string, unknown> | null>(path.resolve(SUPRIMENTOS_BACKUP_DIR, fileName), null);
                if (!item) return null;
                const pdfFileName = typeof item.pdfFileName === 'string' ? item.pdfFileName : fileName.replace(/\.json$/i, '.pdf');
                const pdfExists = await fs.access(path.resolve(SUPRIMENTOS_BACKUP_DIR, pdfFileName)).then(() => true).catch(() => false);
                return {
                  requestNumber: String(item.requestNumber || 'Sem número'),
                  savedAt: String(item.savedAt || ''),
                  project: String(item.project || ''),
                  requester: String(item.requester || ''),
                  pdfFileName: pdfExists ? pdfFileName : null,
                };
              }));
            items.sort((first, second) => String(second?.savedAt || '').localeCompare(String(first?.savedAt || '')));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ items: items.filter((item): item is NonNullable<typeof item> => item !== null) }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao carregar as solicitações salvas.' }));
            return;
          }
        }

        if (url.pathname === '/api/nfpg/data' && req.method === 'GET') {
          try {
            await ensureNfpgDir();
            const cache = await readJsonFile<{ items?: Array<Record<string, unknown>>; generatedAt?: string }>(
              NFPG_CACHE_FILE,
              { items: [] },
            );
            const state = await readJsonFile<{ lastSyncAt?: string }>(NFPG_STATE_FILE, {});

            const requestedStart = clampIsoDate(url.searchParams.get('startDate') || NFPG_MIN_DATE);
            const requestedEnd = clampIsoDate(url.searchParams.get('endDate') || NFPG_MAX_DATE);
            const startDate = requestedStart <= requestedEnd ? requestedStart : requestedEnd;
            const endDate = requestedEnd >= requestedStart ? requestedEnd : requestedStart;

            const filtered = (cache.items || []).filter(item => {
              const invoiceDate = getInvoiceDate(item);
              return invoiceDate >= startDate && invoiceDate <= endDate;
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              source: 'backup-folder',
              startDate,
              endDate,
              total: filtered.length,
              generatedAt: cache.generatedAt || null,
              lastSyncAt: state.lastSyncAt || null,
              items: filtered,
            }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao carregar backup NFpg.' }));
            return;
          }
        }

        if (url.pathname === '/api/fluxocaixa/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            await execAsync('node scripts/modulos/fluxo_caixa/extract-fluxo-caixa.mjs');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ 
              ok: true, 
              endpointUsed: '/api/fluxocaixa/sync', 
              total: 0, 
              fetchedInWindow: 0, 
              incrementalWindow: { startDate: '', endDate: '' }, 
              lastSyncAt: new Date().toISOString() 
            }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync Fluxo Caixa.' }));
            return;
          }
        }

        if (url.pathname === '/api/suprimentos/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            await execAsync('node scripts/modulos/suprimentos/extract-suprimentos.mjs');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ 
              ok: true, 
              endpointUsed: '/api/suprimentos/sync', 
              total: 0, 
              fetchedInWindow: 0, 
              incrementalWindow: { startDate: '', endDate: '' }, 
              lastSyncAt: new Date().toISOString() 
            }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync Suprimentos.' }));
            return;
          }
        }

        if (url.pathname === '/api/nfpg/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            const result = await runSharedSync('nfpg', () => syncNfpg(env));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          } catch (error) {
            if (isRateLimitedError(error)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(buildRateLimitedSyncFallback(error instanceof Error ? error.message : 'Rate limit no Sienge.')));
              return;
            }

            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync NFpg.' }));
            return;
          }
        }

        if (url.pathname === '/api/rfaturada/data' && req.method === 'GET') {
          try {
            await ensureRfaturadaCompanyBackupDir();
            const items = await loadReceitaOperacionalBackupItems();
            const state = await readJsonFile<{ lastSyncAt?: string }>(RFATURADA_STATE_FILE, {});

            const requestedStart = clampIsoDate(url.searchParams.get('startDate') || NFPG_MIN_DATE);
            const requestedEnd = clampIsoDate(url.searchParams.get('endDate') || NFPG_MAX_DATE);
            const requestedCompanyId = url.searchParams.get('companyId');
            const requestedCompanyName = (url.searchParams.get('empresa') || url.searchParams.get('companyName') || '').trim().toUpperCase();
            const startDate = requestedStart <= requestedEnd ? requestedStart : requestedEnd;
            const endDate = requestedEnd >= requestedStart ? requestedEnd : requestedStart;

            const filtered = items.filter(item => {
              const movementDate = getMovementDate(item);
              if (!(movementDate >= startDate && movementDate <= endDate)) {
                return false;
              }

              if (requestedCompanyId && String(item.companyId ?? '') !== requestedCompanyId) {
                return false;
              }

              if (requestedCompanyName) {
                const itemCompanyName = String(item.companyName ?? '').trim().toUpperCase();
                if (itemCompanyName !== requestedCompanyName) {
                  return false;
                }
              }

              return true;
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              source: 'receita-operacional-excel',
              startDate,
              endDate,
              total: filtered.length,
              generatedAt: new Date().toISOString(),
              lastSyncAt: state.lastSyncAt || null,
              items: filtered,
            }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao carregar backup Rfaturada.' }));
            return;
          }
        }

        if (url.pathname === '/api/rfaturada/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            const result = await runSharedSync('rfaturada', () => syncRfaturada(env));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          } catch (error) {
            if (isRateLimitedError(error)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(buildRateLimitedSyncFallback(error instanceof Error ? error.message : 'Rate limit no Sienge.')));
              return;
            }

            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync Rfaturada.' }));
            return;
          }
        }

        if (url.pathname === '/api/custoreal/data' && req.method === 'GET') {
          try {
            await ensureCustoRealDir();
            const cache = await readJsonFile<{ items?: Array<Record<string, unknown>>; generatedAt?: string }>(
              CUSTO_REAL_CACHE_FILE,
              { items: [] },
            );
            const state = await readJsonFile<{ lastSyncAt?: string }>(CUSTO_REAL_STATE_FILE, {});

            const requestedStart = clampIsoDate(url.searchParams.get('startDate') || NFPG_MIN_DATE);
            const requestedEnd = clampIsoDate(url.searchParams.get('endDate') || NFPG_MAX_DATE);
            const startDate = requestedStart <= requestedEnd ? requestedStart : requestedEnd;
            const endDate = requestedEnd >= requestedStart ? requestedEnd : requestedStart;

            const filtered = (cache.items || []).filter(item => {
              const eventDate = getCustoRealDate(item);
              return eventDate >= startDate && eventDate <= endDate;
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              source: 'backup-folder',
              startDate,
              endDate,
              total: filtered.length,
              generatedAt: cache.generatedAt || null,
              lastSyncAt: state.lastSyncAt || null,
              items: filtered,
            }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao carregar backup CustoReal.' }));
            return;
          }
        }

        if (url.pathname === '/api/custoreal/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            const result = await runSharedSync('custoreal', () => syncCustoReal(env));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          } catch (error) {
            if (isRateLimitedError(error)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(buildRateLimitedSyncFallback(error instanceof Error ? error.message : 'Rate limit no Sienge.')));
              return;
            }

            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync CustoReal.' }));
            return;
          }
        }

        if (url.pathname === '/api/recebimento/data' && req.method === 'GET') {
          try {
            const cache = await readJsonFile<{ items: Array<Record<string, unknown>>; total?: number }>(
              RECEBIMENTO_CAIXA_CACHE_FILE,
              { items: [] },
            );
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, items: cache.items || [], total: cache.total ?? cache.items?.length ?? 0 }));
            return;
          } catch (error) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha ao carregar backup Recebimento Caixa.' }));
            return;
          }
        }

        if (url.pathname === '/api/recebimento/sync' && req.method === 'POST') {
          try {
            await readRequestBody(req);
            const result = await runSharedSync('recebimento', () => syncRecebimentoCaixa(env));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, ...result }));
            return;
          } catch (error) {
            if (isRateLimitedError(error)) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(buildRateLimitedSyncFallback(error instanceof Error ? error.message : 'Rate limit no Sienge.')));
              return;
            }

            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Falha no sync Recebimento Caixa.' }));
            return;
          }
        }

        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const rawEnv = loadEnv(mode, process.cwd(), '');
  const env: SiengeEnv = {
    subdomain: rawEnv.SIENGE_SUBDOMAIN || rawEnv.VITE_SIENGE_SUBDOMAIN || '',
    accessName: rawEnv.SIENGE_API_USER || rawEnv.VITE_SIENGE_ACCESS_NAME || '',
    token: rawEnv.SIENGE_API_PASSWORD || rawEnv.VITE_SIENGE_TOKEN || '',
    baseUrl: rawEnv.VITE_SIENGE_BASE_URL || '',
  };

  return {
    plugins: [react(), tailwindcss(), createNfpgPlugin(env)],
    server: {
      host: true,
      port: 3000,
      strictPort: true,
    },
    preview: {
      host: true,
      port: 4173,
      strictPort: true,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
