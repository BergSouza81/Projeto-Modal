import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import XLSX from 'xlsx';
import { generateSuprimentosDadosFromCache } from '../suprimentos/generate-suprimentos-dados-from-cache.mjs';

async function loadEnvFile(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      const separatorIndex = trimmed.indexOf('=');

      if (separatorIndex <= 0) {
        continue;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      let value = trimmed.slice(separatorIndex + 1).trim();

      if (!key || process.env[key]) {
        continue;
      }

      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }

      process.env[key] = value;
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error;
    }
  }
}

await loadEnvFile(path.join(process.cwd(), '.env'));

const cwd = process.cwd();
const bancoDir = path.join(cwd, 'banco');
const publicBancoDir = path.join(cwd, 'public', 'banco');
const backupRootDir = path.join(publicBancoDir, 'backup');
const moduleJsonTargets = {
  'clientes.json': 'Relatorio/clientes.json',
  'empresas.json': 'Relatorio/empresas.json',
  'manifest.json': 'Relatorio/manifest.json',
  'obras.json': 'Obras/obras.json',
  'compras.json': 'Compras/compras.json',
  'comprasItens.json': 'Compras/comprasItens.json',
  'entregas.json': 'Suprimentos/entregas.json',
  'insumos.json': 'Suprimentos/insumos.json',
  'almoxarifado.json': 'Suprimentos/almoxarifado.json',
  'suprimentos-dados.json': 'backup/Suprimentos/suprimentos-dados.json',
  'financeiro.json': 'Financeiro/financeiro.json',
  'rh.json': 'RH/rh.json',
  'usuarios.json': 'RH/usuarios.json',
};

const config = {
  subdomain: process.env.SIENGE_SUBDOMAIN || process.env.VITE_SIENGE_SUBDOMAIN || '',
  apiUser: process.env.SIENGE_API_USER || process.env.VITE_SIENGE_ACCESS_NAME || '',
  apiPassword: process.env.SIENGE_API_PASSWORD || process.env.VITE_SIENGE_TOKEN || '',
  startDate: process.env.SIENGE_START_DATE || '2026-01-01',
  endDate: process.env.SIENGE_END_DATE || '2027-12-31',
};

if (!config.subdomain) {
  throw new Error(
    'Missing SIENGE_SUBDOMAIN. The documented Sienge API URL is https://api.sienge.com.br/{subdominio}/public/api/v1/{recurso}.',
  );
}

const BASE_URL = `https://api.sienge.com.br/${config.subdomain}/public/api/v1`;
const AUTH_HEADER = `Basic ${Buffer.from(`${config.apiUser}:${config.apiPassword}`).toString('base64')}`;

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

function flattenForSpreadsheet(item) {
  const flat = {};
  for (const [key, value] of Object.entries(item || {})) {
    if (Array.isArray(value) || (value && typeof value === 'object')) {
      flat[key] = JSON.stringify(value);
    } else {
      flat[key] = value;
    }
  }
  return flat;
}

function writeWorkbook(filePath, rows) {
  const normalizedRows = rows.length > 0 ? rows.map(flattenForSpreadsheet) : [{ status: 'empty' }];
  const worksheet = XLSX.utils.json_to_sheet(normalizedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Dados');
  XLSX.writeFile(workbook, filePath);
}

function isLegacySnapshotFile(fileName, excelBaseName) {
  return fileName.toLowerCase().startsWith(`${excelBaseName.toLowerCase()}-`) && fileName.toLowerCase().endsWith('.xlsx');
}

async function removeLegacySnapshots(backupDir, excelBaseName) {
  const files = await fs.readdir(backupDir);
  const legacyFiles = files.filter(fileName => isLegacySnapshotFile(fileName, excelBaseName));

  await Promise.all(
    legacyFiles.map(fileName => fs.unlink(path.join(backupDir, fileName)).catch(() => undefined)),
  );
}

async function persistModuleBackup({
  folder,
  cacheFileName,
  excelBaseName,
  cachePayload,
  spreadsheetRows,
}) {
  const backupDir = path.join(backupRootDir, folder);
  await ensureDir(backupDir);

  const generatedAt = new Date().toISOString();

  const cacheFilePath = path.join(backupDir, cacheFileName);
  const stateFilePath = path.join(backupDir, 'sync-state.json');
  const latestExcelPath = path.join(backupDir, `${excelBaseName}.xlsx`);

  await fs.writeFile(
    cacheFilePath,
    `${JSON.stringify({
      generatedAt,
      source: 'sienge-sync-script',
      total: Array.isArray(spreadsheetRows) ? spreadsheetRows.length : 0,
      ...cachePayload,
    }, null, 2)}\n`,
    'utf8',
  );

  await fs.writeFile(
    stateFilePath,
    `${JSON.stringify({
      lastSyncAt: generatedAt,
      source: 'sienge-sync-script',
      cacheFileName,
      excelBaseName,
      total: Array.isArray(spreadsheetRows) ? spreadsheetRows.length : 0,
    }, null, 2)}\n`,
    'utf8',
  );

  writeWorkbook(latestExcelPath, Array.isArray(spreadsheetRows) ? spreadsheetRows : []);
  await removeLegacySnapshots(backupDir, excelBaseName);
}

async function writeJson(fileName, data) {
  const serialized = `${JSON.stringify(data, null, 2)}\n`;
  const targets = [];

  const moduleRelativePath = moduleJsonTargets[fileName];
  if (!moduleRelativePath) {
    throw new Error(`Arquivo ${fileName} sem mapeamento de modulo em moduleJsonTargets.`);
  }

  targets.push(path.join(bancoDir, moduleRelativePath));
  targets.push(path.join(publicBancoDir, moduleRelativePath));

  await Promise.all(
    targets.map(async targetPath => {
      await ensureDir(path.dirname(targetPath));
      await fs.writeFile(targetPath, serialized, 'utf8');
    }),
  );
}

async function readJsonIfExists(filePath, fallback = null) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return fallback;
    }

    throw error;
  }
}

async function loadValidatedReceitaOperacionalRows() {
  const receitaOperacionalDir = path.join(cwd, 'banco', 'Financeiro', 'ReceitaOperacional');

  try {
    const files = (await fs.readdir(receitaOperacionalDir))
      .filter(fileName => /^Receitas Operacionais - .+\.xlsx$/i.test(fileName));
    const rows = [];

    for (const fileName of files) {
      const workbookPath = path.join(receitaOperacionalDir, fileName);
      const workbook = XLSX.readFile(workbookPath);
      const sheet = workbook.Sheets['Receitas Operacionais'];

      if (!sheet) {
        continue;
      }

      rows.push(...XLSX.utils.sheet_to_json(sheet, { defval: null }));
    }

    return rows;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

function normalizeCollection(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  const candidates = [
    payload?.results,
    payload?.data,
    payload?.items,
    payload?.content,
    payload?.value,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

async function siengeRequest(resourcePath, query = {}) {
  const url = new URL(`${BASE_URL}${resourcePath.startsWith('/') ? resourcePath : `/${resourcePath}`}`);

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url, {
    headers: {
      Authorization: AUTH_HEADER,
      Accept: 'application/json',
    },
  });

  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') && text ? JSON.parse(text) : text;

  if (!response.ok) {
    const error = new Error(`Sienge request failed (${response.status}) for ${url}`);
    error.status = response.status;
    error.body = body;
    error.retryAfter = response.headers.get('retry-after');
    throw error;
  }

  return body;
}

function getRetryDelayMs(response, attempt) {
  const retryAfter = response?.retryAfter;

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds) && seconds > 0) {
      return seconds * 1000;
    }
  }

  return Math.min(1000 * 2 ** attempt, 15000);
}

async function siengeRequestWithRetry(resourcePath, query = {}, options = {}) {
  const maxAttempts = options.maxAttempts ?? 3;

  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await siengeRequest(resourcePath, query);
    } catch (error) {
      lastError = error;

      if (error?.status !== 429 || attempt === maxAttempts) {
        throw error;
      }

      const delayMs = getRetryDelayMs(error, attempt);
      console.warn(
        `Sienge respondeu 429 para ${resourcePath}. Tentativa ${attempt}/${maxAttempts}. Aguardando ${delayMs}ms antes de tentar novamente.`,
      );
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

async function fetchPaged(resourcePath, baseQuery = {}) {
  const limit = 200;
  let offset = 0;
  const allItems = [];
  const pages = [];

  while (true) {
    const payload = await siengeRequestWithRetry(resourcePath, {
      ...baseQuery,
      limit,
      offset,
    });

    const items = normalizeCollection(payload);
    pages.push(payload);
    allItems.push(...items);

    if (items.length < limit || items.length === 0) {
      break;
    }

    offset += limit;
  }

  return {
    resourcePath,
    fetchedAt: new Date().toISOString(),
    total: allItems.length,
    pages: pages.length,
    items: allItems,
    rawPages: pages,
  };
}

async function fetchWithFallback(candidates, key, hint) {
  let lastError = null;

  for (const candidate of candidates) {
    try {
      const payload = await fetchPaged(candidate.path, candidate.query || {});
      return {
        ...payload,
        endpointUsed: candidate.path,
        fetchError: null,
      };
    } catch (error) {
      lastError = error;
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    total: 0,
    pages: 0,
    items: [],
    rawPages: [],
    endpointUsed: null,
    fetchError: {
      resource: key,
      path: candidates.map(candidate => candidate.path).join(' | '),
      status: lastError?.status ?? null,
      message: lastError?.message ?? `Falha ao carregar recurso ${key}.`,
      hint,
    },
  };
}

function firstNonEmptyValue(record, keys) {
  for (const key of keys) {
    const value = record?.[key];

    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }

  return null;
}

function normalizeOrderDeliveryRecords(payload) {
  return (payload.items || []).map(item => ({
    orderId: firstNonEmptyValue(item, ['orderId', 'purchaseOrderId', 'purchase_order_id', 'idPedidoCompra']),
    orderNumber: firstNonEmptyValue(item, ['orderNumber', 'purchaseOrderNumber', 'formattedPurchaseOrderId', 'numeroPedidoCompra']),
    effectiveDeliveryDate: firstNonEmptyValue(item, [
      'effectiveDeliveryDate',
      'deliveryDate',
      'deliveredAt',
      'deliveredDate',
      'receivedAt',
      'receiptDate',
      'movementDate',
      'date',
    ]),
    quantity: firstNonEmptyValue(item, ['quantity', 'deliveredQuantity', 'receivedQuantity']),
    status: firstNonEmptyValue(item, ['status', 'deliveryStatus']),
    buildingId: firstNonEmptyValue(item, ['buildingId', 'costCenterId']),
    sourceEndpoint: payload.endpointUsed,
    raw: item,
  }));
}

function mergePurchaseOrdersWithDeliveries(comprasPayload, deliveriesPayload) {
  const deliveryByOrderId = new Map();
  const deliveryByOrderNumber = new Map();

  for (const delivery of deliveriesPayload.items || []) {
    const normalizedDate = typeof delivery.effectiveDeliveryDate === 'string' ? delivery.effectiveDeliveryDate : null;

    if (!normalizedDate) {
      continue;
    }

    if (delivery.orderId !== null && delivery.orderId !== undefined) {
      deliveryByOrderId.set(String(delivery.orderId), delivery);
    }

    if (delivery.orderNumber !== null && delivery.orderNumber !== undefined) {
      deliveryByOrderNumber.set(String(delivery.orderNumber), delivery);
    }
  }

  return {
    ...comprasPayload,
    deliveryDataset: {
      endpointUsed: deliveriesPayload.endpointUsed,
      total: deliveriesPayload.total,
      fetchError: deliveriesPayload.fetchError,
    },
    items: (comprasPayload.items || []).map(order => {
      const matchedDelivery = deliveryByOrderId.get(String(order.id))
        || deliveryByOrderNumber.get(String(order.formattedPurchaseOrderId ?? order.id));

      return {
        ...order,
        effectiveDeliveryDate: matchedDelivery?.effectiveDeliveryDate ?? null,
        effectiveDeliverySource: matchedDelivery?.sourceEndpoint ?? null,
      };
    }),
  };
}

async function fetchOrderDeliveries() {
  const payload = await fetchWithFallback(
    [
      {
        path: '/purchase-order-deliveries',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
      {
        path: '/purchase-orders-deliveries',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
      {
        path: '/subsystems/suprimentos/pedidos-compra/entregas',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
    ],
    'entregasPedidos',
    'Verifique se o tenant expõe um endpoint de entregas de pedidos de compra e se o usuário possui permissão de Suprimentos.',
  );

  const items = normalizeOrderDeliveryRecords(payload);

  return {
    fetchedAt: payload.fetchedAt,
    total: items.length,
    endpointUsed: payload.endpointUsed,
    fetchError: payload.fetchError,
    items,
    rawItems: payload.items || [],
  };
}

async function readSavedWarehouseRequests() {
  const suprimentosDir = path.join(backupRootDir, 'Suprimentos');
  const files = await fs.readdir(suprimentosDir).catch(error => {
    if (error?.code === 'ENOENT') {
      return [];
    }

    throw error;
  });

  const requestFiles = files.filter(fileName => /^solicitacao-compra-.+\.json$/i.test(fileName));
  const requests = await Promise.all(
    requestFiles.map(async fileName => {
      const payload = await readJsonIfExists(path.join(suprimentosDir, fileName), null);

      if (!payload) {
        return null;
      }

      const items = Array.isArray(payload.items) ? payload.items : [];

      return {
        requestNumber: payload.requestNumber ?? null,
        requestDate: payload.date ?? null,
        neededBy: payload.neededBy ?? null,
        project: payload.project ?? null,
        requester: payload.requester ?? payload.requesterName ?? null,
        warehouseMovement: payload.warehouseMovement ?? null,
        warehouseDate: payload.warehouseDate ?? null,
        warehouseContact: payload.warehouseContact ?? null,
        savedAt: payload.savedAt ?? null,
        totalItems: items.length,
        items,
        sourceFileName: fileName,
      };
    }),
  );

  return {
    fetchedAt: new Date().toISOString(),
    total: requests.filter(Boolean).length,
    items: requests.filter(Boolean),
  };
}

async function fetchAlmoxarifado() {
  const saldosEstoque = await fetchWithFallback(
    [
      { path: '/inventory-balances', query: { date: config.endDate } },
      { path: '/stock-balances', query: { date: config.endDate } },
      { path: '/warehouse-stock-balances', query: { date: config.endDate } },
      { path: '/subsystems/suprimentos/almoxarifado/saldos', query: { date: config.endDate } },
    ],
    'saldosEstoque',
    'Saldo de estoque pode exigir companyId, warehouseId ou permissão específica de almoxarifado.',
  );

  const movimentacoesEstoque = await fetchWithFallback(
    [
      {
        path: '/inventory-movements',
        query: { startDate: config.startDate, endDate: config.endDate },
      },
      {
        path: '/stock-movements',
        query: { startDate: config.startDate, endDate: config.endDate },
      },
      {
        path: '/warehouse-movements',
        query: { startDate: config.startDate, endDate: config.endDate },
      },
      {
        path: '/subsystems/suprimentos/almoxarifado/movimentacoes',
        query: { startDate: config.startDate, endDate: config.endDate },
      },
    ],
    'movimentacoesEstoque',
    'Movimentações de almoxarifado podem exigir filtros adicionais e permissão específica do módulo.',
  );

  const requisicoesAlmoxarifado = await readSavedWarehouseRequests();
  const errors = [saldosEstoque.fetchError, movimentacoesEstoque.fetchError].filter(Boolean);

  return {
    fetchedAt: new Date().toISOString(),
    periodoFiltro: { startDate: config.startDate, endDate: config.endDate },
    saldosEstoque,
    movimentacoesEstoque,
    requisicoesAlmoxarifado,
    errors,
  };
}

function extractPurchasedProducts(comprasPayload) {
  const products = [];

  for (const order of comprasPayload.items || []) {
    const possibleItems = [
      order.items,
      order.products,
      order.resources,
      order.purchaseItems,
      order.orderItems,
    ].find(Array.isArray);

    if (possibleItems) {
      for (const item of possibleItems) {
        products.push({
          orderId: order.id ?? order.purchaseOrderId ?? null,
          orderNumber: order.number ?? order.purchaseOrderNumber ?? null,
          supplier: order.supplierName ?? order.supplier?.name ?? (order.supplierId ? `Fornecedor #${order.supplierId}` : null),
          date: order.date ?? order.createdAt ?? null,
          productId: item.id ?? item.resourceId ?? item.productId ?? null,
          description: item.description ?? item.name ?? item.resourceDescription ?? order.internalNotes ?? order.notes ?? null,
          quantity: item.quantity ?? item.amount ?? item.orderedQuantity ?? 1,
          unitPrice: item.unitPrice ?? item.price ?? item.value ?? item.totalPrice ?? item.totalValue ?? order.totalAmount ?? null,
          totalPrice: item.totalPrice ?? item.totalValue ?? order.totalAmount ?? null,
        });
      }

      continue;
    }

    const fallbackDescription = order.internalNotes ?? order.notes ?? `Pedido ${order.formattedPurchaseOrderId ?? order.id}`;
    products.push({
      orderId: order.id ?? null,
      orderNumber: order.formattedPurchaseOrderId ?? order.number ?? null,
      supplier: order.supplierName ?? order.supplier?.name ?? (order.supplierId ? `Fornecedor #${order.supplierId}` : null),
      date: order.date ?? order.createdAt ?? null,
      productId: null,
      description: fallbackDescription,
      quantity: 1,
      unitPrice: order.totalAmount ?? null,
      totalPrice: order.totalAmount ?? null,
    });
  }

  return {
    fetchedAt: new Date().toISOString(),
    total: products.length,
    items: products,
  };
}

function deriveUsuarios(obrasPayload, comprasPayload) {
  const users = new Map();
  const register = (username, source, extra = {}) => {
    if (!username) {
      return;
    }

    const current = users.get(username) || {
      id: username,
      nome: username,
      fontes: new Set(),
      ...extra,
    };

    current.fontes.add(source);
    users.set(username, current);
  };

  for (const obra of obrasPayload.items || []) {
    register(obra.createdBy, 'obras', { ultimaObra: obra.name ?? null });
    register(obra.modifiedBy, 'obras', { ultimaObra: obra.name ?? null });
  }

  for (const compra of comprasPayload.items || []) {
    register(compra.buyerId, 'compras', {
      ultimoPedido: compra.formattedPurchaseOrderId ?? compra.id ?? null,
    });
    register(compra.createdBy, 'compras', {
      ultimoPedido: compra.formattedPurchaseOrderId ?? compra.id ?? null,
    });
    register(compra.modifiedBy, 'compras', {
      ultimoPedido: compra.formattedPurchaseOrderId ?? compra.id ?? null,
    });
  }

  const items = [...users.values()]
    .map(user => ({
      ...user,
      fontes: [...user.fontes],
    }))
    .sort((left, right) => left.nome.localeCompare(right.nome, 'pt-BR'));

  return {
    fetchedAt: new Date().toISOString(),
    status: 'derived-from-sienge-records',
    message: 'Usuários derivados dos responsáveis e autores presentes nas obras e pedidos de compra sincronizados.',
    total: items.length,
    items,
  };
}

async function fetchFinanceiro() {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const threeMonthsAgo = new Date(today);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
  const startDateStr = threeMonthsAgo.toISOString().slice(0, 10);
  const endOfYearStr = `${today.getFullYear()}-12-31`;

  const datasets = {};
  const errors = [];

  const financeResources = [
    { key: 'contasCorrentes', path: '/checking-accounts' },
    { key: 'saldosContas', path: '/accounts-balances', query: { date: todayStr } },
    {
      key: 'extratoContas',
      path: '/accounts-statements',
      query: { startDate: startDateStr, endDate: endOfYearStr },
    },
  ];

  for (const resource of financeResources) {
    try {
      datasets[resource.key] = await fetchPaged(resource.path, resource.query || {});
    } catch (error) {
      errors.push({
        resource: resource.key,
        path: resource.path,
        status: error.status ?? null,
        message: error.message,
        hint:
          resource.key === 'saldosContas'
            ? 'Tente informar companyId. Endpoint pode exigir parâmetros adicionais.'
            : resource.key === 'extratoContas'
            ? 'Endpoint pode exigir companyId ou accountNumber.'
            : undefined,
      });
    }
  }

  datasets.notasFiscaisCompra = await fetchWithFallback(
    [
      {
        path: '/subsystems/suprimentos/notas-fiscais-compra',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
      {
        path: '/purchase-invoices',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
    ],
    'notasFiscaisCompra',
    'Confira se o módulo de Suprimentos está habilitado e se o usuário tem permissão para notas fiscais de compra.',
  );
  if (datasets.notasFiscaisCompra.fetchError) {
    errors.push(datasets.notasFiscaisCompra.fetchError);
  }

  datasets.contasPagarParcelas = await fetchWithFallback(
    [
      {
        path: '/subsystems/financeiro/contas-a-pagar/parcelas',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
          withBankMovements: true,
        },
      },
      {
        path: '/accounts-payable/installments',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
          withBankMovements: true,
        },
      },
    ],
    'contasPagarParcelas',
    'Endpoint pode exigir parâmetros extras (companyId/buildingId) e permissão de Contas a Pagar.',
  );
  if (datasets.contasPagarParcelas.fetchError) {
    errors.push(datasets.contasPagarParcelas.fetchError);
  }

  datasets.contasReceberParcelas = await fetchWithFallback(
    [
      {
        path: '/subsystems/financeiro/contas-a-receber/parcelas',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
      {
        path: '/accounts-receivable/installments',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
        },
      },
    ],
    'contasReceberParcelas',
    'Endpoint pode exigir parâmetros extras (companyId/buildingId) e permissão de Contas a Receber.',
  );
  if (datasets.contasReceberParcelas.fetchError) {
    errors.push(datasets.contasReceberParcelas.fetchError);
  }

  datasets.contasReceberOperacional = await fetchWithFallback(
    [
      {
        path: '/subsystems/financeiro/contas-a-receber/parcelas',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
          selectionType: 'I',
          originsIds: 'CR',
        },
      },
      {
        path: '/accounts-receivable/installments',
        query: {
          startDate: config.startDate,
          endDate: config.endDate,
          selectionType: 'I',
          originsIds: 'CR',
        },
      },
    ],
    'contasReceberOperacional',
    'Receita operacional exige filtro por emissao (selectionType=I) e origem contas a receber (originsIds=CR).',
  );
  if (datasets.contasReceberOperacional.fetchError) {
    errors.push(datasets.contasReceberOperacional.fetchError);
  }

  if (!Array.isArray(datasets.contasReceberOperacional.items) || datasets.contasReceberOperacional.items.length === 0) {
    const validatedRows = await loadValidatedReceitaOperacionalRows();

    if (validatedRows.length > 0) {
      datasets.contasReceberOperacional = {
        fetchedAt: new Date().toISOString(),
        total: validatedRows.length,
        pages: 1,
        items: validatedRows,
        rawPages: [],
        endpointUsed: 'banco/Financeiro/ReceitaOperacional',
        fetchError: null,
      };
    }
  }

  if (!Array.isArray(datasets.contasReceberOperacional.items) || datasets.contasReceberOperacional.items.length === 0) {
    const rfaturadaCachePath = path.join(publicBancoDir, 'backup', 'Financeiro', 'Rfaturada', 'rfaturada-cache.json');
    const rfaturadaCache = await readJsonIfExists(rfaturadaCachePath, null);

    if (Array.isArray(rfaturadaCache?.items) && rfaturadaCache.items.length > 0) {
      datasets.contasReceberOperacional = {
        fetchedAt: rfaturadaCache.generatedAt ?? new Date().toISOString(),
        total: rfaturadaCache.total ?? rfaturadaCache.items.length,
        pages: 1,
        items: rfaturadaCache.items,
        rawPages: [],
        endpointUsed: rfaturadaCache.endpointUsed ?? '/api/rfaturada/data',
        fetchError: null,
      };
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    periodoFiltro: { startDate: startDateStr, endDate: endOfYearStr },
    datasets,
    errors,
  };
}

async function fetchComprasItensRecentes(comprasPayload) {
  const now = new Date();
  const lastMonth = new Date(now);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const lastMonthYYYYMM = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`;

  const recentOrders = (comprasPayload.items || []).filter(
    order => order.date && order.date.startsWith(lastMonthYYYYMM),
  );

  const itemResults = [];
  const errors = [];
  // Limit to avoid excessive API calls
  const ordersToFetch = recentOrders.slice(0, 150);

  await Promise.allSettled(
    ordersToFetch.map(async order => {
      try {
        const resp = await siengeRequestWithRetry(`/purchase-orders/${order.id}/items`);
        const items = normalizeCollection(resp);
        if (items.length > 0) {
          for (const item of items) {
            itemResults.push({
              orderId: order.id,
              orderNumber: order.formattedPurchaseOrderId ?? order.id,
              buildingId: order.buildingId ?? null,
              supplierId: order.supplierId ?? null,
              supplierName: null,
              date: order.date,
              status: order.status,
              authorized: order.authorized,
              deliveryLate: order.deliveryLate,
              internalNotes: order.internalNotes ?? '',
              resourceId: item.resourceId ?? item.id ?? null,
              resourceDescription: item.resourceDescription ?? item.description ?? item.name ?? null,
              quantity: item.quantity ?? item.orderedQuantity ?? 1,
              unitPrice: item.unitPrice ?? item.price ?? null,
              totalPrice: item.totalPrice ?? item.totalValue ?? order.totalAmount ?? null,
              unit: item.unitOfMeasure ?? item.unit ?? null,
            });
          }
        } else {
          itemResults.push({
            orderId: order.id,
            orderNumber: order.formattedPurchaseOrderId ?? order.id,
            buildingId: order.buildingId ?? null,
            supplierId: order.supplierId ?? null,
            supplierName: null,
            date: order.date,
            status: order.status,
            authorized: order.authorized,
            deliveryLate: order.deliveryLate,
            internalNotes: order.internalNotes ?? '',
            resourceId: null,
            resourceDescription: order.internalNotes || order.notes || `Pedido ${order.formattedPurchaseOrderId ?? order.id}`,
            quantity: 1,
            unitPrice: order.totalAmount ?? null,
            totalPrice: order.totalAmount ?? null,
            unit: null,
          });
        }
      } catch (err) {
        errors.push({ orderId: order.id, status: err.status ?? null, message: err.message });
        itemResults.push({
          orderId: order.id,
          orderNumber: order.formattedPurchaseOrderId ?? order.id,
          buildingId: order.buildingId ?? null,
          supplierId: order.supplierId ?? null,
          supplierName: null,
          date: order.date,
          status: order.status,
          authorized: order.authorized,
          deliveryLate: order.deliveryLate,
          internalNotes: order.internalNotes ?? '',
          resourceId: null,
          resourceDescription: order.internalNotes || order.notes || `Pedido ${order.formattedPurchaseOrderId ?? order.id}`,
          quantity: 1,
          unitPrice: order.totalAmount ?? null,
          totalPrice: order.totalAmount ?? null,
          unit: null,
        });
      }
    }),
  );

  return {
    fetchedAt: new Date().toISOString(),
    period: lastMonthYYYYMM,
    totalOrders: recentOrders.length,
    total: itemResults.length,
    errors: errors.length,
    items: itemResults.sort((a, b) => (b.totalPrice ?? 0) - (a.totalPrice ?? 0)),
  };
}

async function fetchRH() {
  const datasets = {};
  const errors = [];
  const rhResources = [
    { key: 'funcionarios', path: '/employees' },
    { key: 'cargos', path: '/job-positions' },
    { key: 'departamentos', path: '/departments' },
  ];

  for (const resource of rhResources) {
    try {
      datasets[resource.key] = await fetchPaged(resource.path);
    } catch (error) {
      errors.push({
        resource: resource.key,
        path: resource.path,
        status: error.status ?? null,
        message: error.message,
      });
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    datasets,
    errors,
  };
}

async function main() {
  await ensureDir(bancoDir);
  await ensureDir(publicBancoDir);
  await ensureDir(backupRootDir);

  const manifest = {
    generatedAt: new Date().toISOString(),
    config: {
      subdomain: config.subdomain,
      apiUser: config.apiUser,
      startDate: config.startDate,
      endDate: config.endDate,
    },
    notes: [
      'clientes, empresas e obras usam endpoints REST documentados do Sienge.',
      'insumos é derivado dos itens de pedidos de compra (extração de nível de pedido).',
      'comprasItens busca itens individuais de cada pedido do último mês via /purchase-orders/{id}/items.',
      'entregas adiciona uma fonte opcional de data efetiva de entrega dos pedidos para enriquecer compras.json.',
      'usuarios é derivado dos responsáveis e autores presentes nas obras e pedidos de compra.',
      'financeiro agrega /checking-accounts, /accounts-balances (com date), /accounts-statements (com startDate/endDate), notas fiscais de compra e parcelas do contas a pagar.',
      'rh tenta /employees, /job-positions e /departments do Sienge.',
      'almoxarifado agrega saldos, movimentações e requisições salvas localmente quando disponíveis.',
    ],
  };

  try {
    const [clientes, empresas, obras, comprasBrutas, financeiro, rh, entregasPedidos, almoxarifado] = await Promise.all([
      fetchPaged('/customers', { onlyActive: true }),
      fetchPaged('/companies'),
      fetchPaged('/enterprises'),
      fetchPaged('/purchase-orders', {
        startDate: config.startDate,
        endDate: config.endDate,
      }),
      fetchFinanceiro(),
      fetchRH(),
      fetchOrderDeliveries(),
      fetchAlmoxarifado(),
    ]);

    const compras = mergePurchaseOrdersWithDeliveries(comprasBrutas, entregasPedidos);

    const usuarios = deriveUsuarios(obras, compras);
    const insumos = extractPurchasedProducts(compras);
    const comprasItens = await fetchComprasItensRecentes(compras);
    
    // Generate derived suprimentos dashboard mock based on REAL data
    const suprimentosDados = generateSuprimentosDadosFromCache(
      obras,
      compras,
      entregasPedidos,
      almoxarifado
    );
    await writeJson('suprimentos-dados.json', suprimentosDados);

    const obras5DItems = (obras.items || []).map(obra => {
      const relatedOrders = (compras.items || []).filter(
        order => order.buildingId === obra.id || order.costCenterId === obra.id,
      );
      const totalComprado = relatedOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
      const atrasoPedidos = relatedOrders.filter(order => order.deliveryLate).length;

      return {
        id: obra.id,
        name: obra.name,
        cliente: obra.companyName || obra.commercialName || null,
        gerenteObra: obra.modifiedBy || obra.createdBy || null,
        pedidosRelacionados: relatedOrders.length,
        totalComprado,
        atrasoPedidos,
      };
    });

    await Promise.all([
      writeJson('clientes.json', clientes),
      writeJson('empresas.json', empresas),
      writeJson('obras.json', obras),
      writeJson('compras.json', compras),
      writeJson('entregas.json', entregasPedidos),
      writeJson('insumos.json', insumos),
      writeJson('comprasItens.json', comprasItens),
      writeJson('financeiro.json', financeiro),
      writeJson('almoxarifado.json', almoxarifado),
      writeJson('rh.json', rh),
      writeJson('usuarios.json', usuarios),
      writeJson('manifest.json', manifest),
      persistModuleBackup({
        folder: 'Compras/API',
        cacheFileName: 'compras-cache.json',
        excelBaseName: 'Compras',
        cachePayload: {
          orders: compras.items || [],
          itens: comprasItens.items || [],
          entregasPedidos: entregasPedidos.items || [],
        },
        spreadsheetRows: comprasItens.items || compras.items || [],
      }),
      persistModuleBackup({
        folder: 'Obras/API',
        cacheFileName: 'obras-cache.json',
        excelBaseName: 'Obras',
        cachePayload: {
          items: obras.items || [],
        },
        spreadsheetRows: obras.items || [],
      }),
      persistModuleBackup({
        folder: 'Suprimentos/API',
        cacheFileName: 'suprimentos-cache.json',
        excelBaseName: 'Suprimentos',
        cachePayload: {
          comprasItens: comprasItens.items || [],
          insumos: insumos.items || [],
        },
        spreadsheetRows: comprasItens.items || insumos.items || [],
      }),
      persistModuleBackup({
        folder: 'Almoxarifado/API',
        cacheFileName: 'almoxarifado-cache.json',
        excelBaseName: 'Almoxarifado',
        cachePayload: {
          saldosEstoque: almoxarifado.saldosEstoque.items || [],
          movimentacoesEstoque: almoxarifado.movimentacoesEstoque.items || [],
          requisicoesAlmoxarifado: almoxarifado.requisicoesAlmoxarifado.items || [],
          errors: almoxarifado.errors || [],
        },
        spreadsheetRows:
          almoxarifado.movimentacoesEstoque.items
          || almoxarifado.requisicoesAlmoxarifado.items
          || almoxarifado.saldosEstoque.items
          || [],
      }),
      persistModuleBackup({
        folder: 'RH/API',
        cacheFileName: 'rh-cache.json',
        excelBaseName: 'RH',
        cachePayload: {
          usuarios: usuarios.items || [],
          datasets: rh.datasets || {},
          errors: rh.errors || [],
        },
        spreadsheetRows: usuarios.items || [],
      }),
      persistModuleBackup({
        folder: 'Obras5D/API',
        cacheFileName: 'obras-5d-cache.json',
        excelBaseName: 'Obras5D',
        cachePayload: {
          items: obras5DItems,
        },
        spreadsheetRows: obras5DItems,
      }),
    ]);

    console.log('Sincronização Sienge concluída. Arquivos gerados em banco/ e public/banco/.');
  } catch (error) {
    manifest.error = {
      message: error.message,
      status: error.status ?? null,
      body: error.body ?? null,
    };

    await writeJson('manifest.json', manifest);

    console.error('Falha ao sincronizar dados do Sienge.');
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();