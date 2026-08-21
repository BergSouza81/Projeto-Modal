import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const inputPath = path.resolve(repoRoot, 'banco', 'Relatorio', 'FATURAMENTO_01_2026_validacao.xlsx');
const outputPath = path.resolve(repoRoot, 'banco', 'Financeiro', 'ReceitaOperacional', 'Receitas Operacionais - DINAMICA EMPREENDIMENTOS.xlsx');

const workbook = XLSX.readFile(inputPath);
const rows = XLSX.utils.sheet_to_json(workbook.Sheets['Por Data de Emissão'], { header: 1, defval: null });

const toIso = value => {
  if (typeof value !== 'string') return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
};

const parseCostCenterId = value => {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d+)/);
  return match ? Number(match[1]) : null;
};

const isInternalMovement = row => {
  const text = [row[1], row[2], row[3]]
    .filter(value => typeof value === 'string' && value.trim() !== '')
    .join(' ')
    .toUpperCase();

  return /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(text);
};

const dataRows = rows
  .slice(4)
  .filter(row => Array.isArray(row) && row[0] && typeof row[0] === 'string' && !String(row[1] ?? '').includes('↳ Subtotal') && !isInternalMovement(row))
  .map(row => ({
    id: `${row[2]}:${row[4]}:${row[5]}`,
    companyId: 1,
    companyName: 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA',
    buildingId: parseCostCenterId(row[0]),
    costCenterId: parseCostCenterId(row[0]),
    costCenterLabel: row[0],
    date: toIso(row[4]),
    issueDate: toIso(row[4]),
    documentNumber: row[2],
    title: row[3],
    description: row[1],
    type: 'Income',
    value: Number(row[5] ?? 0),
    netValue: Number(row[13] ?? 0),
    ir: Number(row[6] ?? 0),
    pis: Number(row[7] ?? 0),
    inss: Number(row[8] ?? 0),
    csll: Number(row[9] ?? 0),
    iss: Number(row[10] ?? 0),
    cofins: Number(row[11] ?? 0),
    csrf: Number(row[12] ?? 0),
    selectionType: 'I',
    originsIds: 'CR',
    sourceEndpoint: 'faturamento-validado-pdf',
  }))
  .filter(item => item.date && item.documentNumber);

const outputWorkbook = XLSX.utils.book_new();
const filtroSheet = XLSX.utils.aoa_to_sheet([
  ['Campo', 'Valor'],
  ['Relatório', 'Receitas Operacionais'],
  ['Empresa', 'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA'],
  ['Período inicial', '2026-01-01'],
  ['Período final', '2026-01-31'],
  ['selectionType', 'I'],
  ['originsIds', 'CR'],
  ['Origem', 'Faturamento validado a partir do PDF do Sienge'],
  ['Tela Sienge', 'Financeiro > Contas a Receber > Relatórios > Outros Relatórios > Faturamento'],
  ['Total registros', dataRows.length],
  ['Total valor', dataRows.reduce((sum, row) => sum + row.value, 0)],
]);
const dataSheet = XLSX.utils.json_to_sheet(dataRows);
XLSX.utils.book_append_sheet(outputWorkbook, filtroSheet, 'Filtro');
XLSX.utils.book_append_sheet(outputWorkbook, dataSheet, 'Receitas Operacionais');
XLSX.writeFile(outputWorkbook, outputPath);

console.log(JSON.stringify({ outputPath, total: dataRows.length, totalValue: dataRows.reduce((sum, row) => sum + row.value, 0) }, null, 2));
