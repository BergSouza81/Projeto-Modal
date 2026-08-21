import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const cachePath = path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'Rfaturada', 'rfaturada-cache.json');
const companiesPath = path.resolve(repoRoot, 'banco', 'Relatorio', 'empresas.json');
const outputDir = path.resolve(repoRoot, 'banco', 'Financeiro', 'ReceitaOperacional');
const validatedDinamicaPath = path.resolve(outputDir, 'Receitas Operacionais - DINAMICA EMPREENDIMENTOS.xlsx');

const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf8')).items || [];

const companyById = new Map(
  companies.map(company => [
    Number(company.id),
    {
      id: Number(company.id),
      name: String(company.name || '').trim(),
      tradeName: String(company.tradeName || '').trim(),
      displayName: String(company.tradeName || company.name || `Empresa ${company.id}`).trim(),
    },
  ]),
);

const sanitizeFileName = value => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[\\/:*?"<>|]/g, '-')
  .replace(/\s+/g, ' ')
  .trim();

const asNumber = value => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const normalizeCacheItem = item => {
  const companyInfo = companyById.get(Number(item.companyId)) || null;
  return {
    id: item.id ?? null,
    companyId: asNumber(item.companyId),
    companyName: item.companyName ?? companyInfo?.name ?? null,
    companyTradeName: companyInfo?.tradeName || item.companyName || null,
    buildingId: asNumber(item.buildingId),
    costCenterId: asNumber(item.costCenterId),
    costCenterLabel: item.costCenterLabel ?? item.costCenterName ?? null,
    date: item.date ?? item.issueDate ?? item.emissionDate ?? item.invoiceDate ?? null,
    issueDate: item.issueDate ?? item.date ?? null,
    documentNumber: item.documentNumber ?? null,
    title: item.title ?? null,
    description: item.description ?? null,
    type: item.type ?? null,
    value: asNumber(item.value ?? item.amount),
    netValue: asNumber(item.netValue),
    ir: asNumber(item.ir),
    pis: asNumber(item.pis),
    inss: asNumber(item.inss),
    csll: asNumber(item.csll),
    iss: asNumber(item.iss),
    cofins: asNumber(item.cofins),
    csrf: asNumber(item.csrf),
    selectionType: item.selectionType ?? 'I',
    originsIds: item.originsIds ?? 'CR',
    sourceEndpoint: item.sourceEndpoint ?? null,
  };
};

const makeKey = item => [
  item.companyId ?? '-',
  item.date ?? '-',
  item.documentNumber ?? '-',
  item.description ?? '-',
  item.value ?? '-',
].join(':');

const isInternalMovement = item => {
  const text = [item.documentNumber, item.title, item.description]
    .filter(value => typeof value === 'string' && value.trim() !== '')
    .join(' ')
    .toUpperCase();

  return /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(text);
};

const allNormalized = (cache.items || [])
  .map(normalizeCacheItem)
  .filter(item => item.companyId != null && item.date && item.value != null);

const validDinamicaRows = (() => {
  if (!fs.existsSync(validatedDinamicaPath)) {
    return [];
  }
  const workbook = XLSX.readFile(validatedDinamicaPath);
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets['Receitas Operacionais'], { defval: null });
  return rows
    .map(row => ({
      id: row.id ?? null,
      companyId: asNumber(row.companyId) ?? 1,
      companyName: row.companyName ?? 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA',
      companyTradeName: 'DINAMICA EMPREENDIMENTOS',
      buildingId: asNumber(row.buildingId),
      costCenterId: asNumber(row.costCenterId),
      costCenterLabel: row.costCenterLabel ?? null,
      date: row.date ?? row.issueDate ?? null,
      issueDate: row.issueDate ?? row.date ?? null,
      documentNumber: row.documentNumber ?? null,
      title: row.title ?? null,
      description: row.description ?? null,
      type: row.type ?? 'Income',
      value: asNumber(row.value),
      netValue: asNumber(row.netValue),
      ir: asNumber(row.ir),
      pis: asNumber(row.pis),
      inss: asNumber(row.inss),
      csll: asNumber(row.csll),
      iss: asNumber(row.iss),
      cofins: asNumber(row.cofins),
      csrf: asNumber(row.csrf),
      selectionType: row.selectionType ?? 'I',
      originsIds: row.originsIds ?? 'CR',
      sourceEndpoint: row.sourceEndpoint ?? 'faturamento-validado-pdf',
    }))
    .filter(item => item.companyId === 1 && item.date && item.value != null && String(item.date).startsWith('2026-01') && !isInternalMovement(item));
})();

const grouped = new Map();
for (const item of allNormalized) {
  const companyId = Number(item.companyId);
  const companyInfo = companyById.get(companyId);
  const companyName = companyInfo?.displayName || item.companyTradeName || item.companyName || `Empresa ${companyId}`;
  const key = `${companyId}::${companyName}`;
  const current = grouped.get(key) || [];
  current.push(item);
  grouped.set(key, current);
}

fs.mkdirSync(outputDir, { recursive: true });
for (const fileName of fs.readdirSync(outputDir)) {
  if (/^Receitas Operacionais - .+\.xlsx$/i.test(fileName)) {
    fs.unlinkSync(path.resolve(outputDir, fileName));
  }
}

for (const [groupKey, items] of grouped.entries()) {
  const [companyIdText, companyName] = groupKey.split('::');
  const companyId = Number(companyIdText);
  const merged = new Map();

  const baseItems = companyId === 1
    ? items.filter(item => !String(item.date).startsWith('2026-01'))
    : items;

  for (const item of baseItems) {
    merged.set(makeKey(item), item);
  }

  if (companyId === 1) {
    for (const item of validDinamicaRows) {
      merged.set(makeKey(item), item);
    }
  }

  const mergedRows = [...merged.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const workbook = XLSX.utils.book_new();
  const filtroSheet = XLSX.utils.aoa_to_sheet([
    ['Campo', 'Valor'],
    ['Relatório', 'Receitas Operacionais'],
    ['Empresa', companyById.get(companyId)?.name || companyName],
    ['Nome exibido', companyName],
    ['Período inicial', '2026-01-01'],
    ['Período final', new Date().toISOString().slice(0, 10)],
    ['selectionType', 'I'],
    ['originsIds', 'CR'],
    ['Tela Sienge', 'Financeiro > Contas a Receber > Relatórios > Contas a Receber / Faturamento'],
    ['Fonte principal do card', 'banco/Financeiro/ReceitaOperacional'],
    ['Total registros', mergedRows.length],
    ['Total valor', mergedRows.reduce((sum, item) => sum + Number(item.value || 0), 0)],
  ]);
  const dataSheet = XLSX.utils.json_to_sheet(mergedRows.map(item => ({
    id: item.id,
    companyId: item.companyId,
    companyName: item.companyName,
    companyTradeName: item.companyTradeName,
    buildingId: item.buildingId,
    costCenterId: item.costCenterId,
    costCenterLabel: item.costCenterLabel,
    date: item.date,
    issueDate: item.issueDate,
    documentNumber: item.documentNumber,
    title: item.title,
    description: item.description,
    type: item.type,
    value: item.value,
    netValue: item.netValue,
    ir: item.ir,
    pis: item.pis,
    inss: item.inss,
    csll: item.csll,
    iss: item.iss,
    cofins: item.cofins,
    csrf: item.csrf,
    selectionType: item.selectionType,
    originsIds: item.originsIds,
    sourceEndpoint: item.sourceEndpoint,
  })));
  XLSX.utils.book_append_sheet(workbook, filtroSheet, 'Filtro');
  XLSX.utils.book_append_sheet(workbook, dataSheet, 'Receitas Operacionais');
  const fileName = `Receitas Operacionais - ${sanitizeFileName(companyName)}.xlsx`;
  XLSX.writeFile(workbook, path.resolve(outputDir, fileName));
}

console.log(JSON.stringify({
  outputDir,
  companies: [...grouped.keys()].length,
  totalRows: allNormalized.length,
  dinamicaJanuaryOverrideRows: validDinamicaRows.length,
}, null, 2));
