import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const cwd = process.cwd();
const financePaths = [
  path.join(cwd, 'banco', 'Financeiro', 'financeiro.json'),
  path.join(cwd, 'public', 'banco', 'Financeiro', 'financeiro.json'),
];
const reportDir = path.join(cwd, 'banco', 'Relatorio');
const publicReportDir = path.join(cwd, 'public', 'banco', 'Relatorio');
const defaultInputDir = path.join(reportDir, 'FaturamentoOficial');
const importAuditPath = path.join(reportDir, 'receita-operacional-import-oficial.json');
const officialMonthlyOutputPaths = [
  path.join(reportDir, 'receita-operacional-oficial-por-mes.json'),
  path.join(publicReportDir, 'receita-operacional-oficial-por-mes.json'),
];

const toUpperNoAccent = value => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toUpperCase();

const parseNumber = value => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return NaN;
};

const toIsoDate = value => {
  const text = String(value ?? '').trim();
  if (!text) return '';

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toYearMonth = value => {
  const text = String(value ?? '').trim();
  if (!text) return '';

  const isoMonth = /^(\d{4})-(\d{2})$/.exec(text);
  if (isoMonth) return `${isoMonth[1]}-${isoMonth[2]}`;

  const brMonth = /^(\d{2})\/(\d{4})$/.exec(text);
  if (brMonth) return `${brMonth[2]}-${brMonth[1]}`;

  const isoDate = toIsoDate(text);
  if (isoDate) return isoDate.slice(0, 7);

  return '';
};

const round2 = value => Math.round(value * 100) / 100;

const firstNonEmpty = (row, aliases) => {
  for (const alias of aliases) {
    if (row[alias] !== undefined && row[alias] !== null && String(row[alias]).trim() !== '') {
      return row[alias];
    }
  }
  return null;
};

const normalizeRowKeys = row => {
  const normalized = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[toUpperNoAccent(key)] = value;
  }
  return normalized;
};

const pickFile = () => {
  const explicit = process.argv[2];
  if (explicit) {
    const resolved = path.isAbsolute(explicit) ? explicit : path.join(cwd, explicit);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Arquivo nao encontrado: ${resolved}`);
    }
    return resolved;
  }

  if (!fs.existsSync(defaultInputDir)) {
    throw new Error(
      `Pasta de importacao nao encontrada: ${defaultInputDir}. Crie a pasta e coloque o XLSX/CSV exportado do Sienge.`,
    );
  }

  const candidates = fs.readdirSync(defaultInputDir)
    .filter(file => /\.(xlsx|xls|csv)$/i.test(file))
    .map(file => path.join(defaultInputDir, file));

  if (candidates.length === 0) {
    throw new Error(`Nenhum arquivo XLSX/CSV encontrado em ${defaultInputDir}.`);
  }

  candidates.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return candidates[0];
};

const loadOfficialRows = filePath => {
  if (/\.json$/i.test(filePath)) {
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(payload)) {
      return payload;
    }
    if (payload && typeof payload === 'object' && Array.isArray(payload.items)) {
      return payload.items;
    }
    return [];
  }

  const workbook = XLSX.readFile(filePath, { cellDates: false });
  let rows = [];

  for (const sheetName of workbook.SheetNames) {
    const sheetRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: null });
    if (sheetRows.length > rows.length) {
      rows = sheetRows;
    }
  }

  return rows;
};

const mapMonthlyOfficialRow = normalizedRow => {
  const month = toYearMonth(firstNonEmpty(normalizedRow, [
    'MONTH',
    'MES',
    'COMPETENCIA',
    'PERIODO',
    'PERIOD',
    'ISSUEDATE',
    'EMISSIONDATE',
    'INVOICEDATE',
    'DOCUMENTISSUEDATE',
    'DATA',
    'DATE',
  ]));

  const gross = parseNumber(firstNonEmpty(normalizedRow, [
    'GROSS',
    'VALOR BRUTO',
    'VALOR_BRUTO',
    'TOTAL BRUTO',
    'TOTAL',
    'VALUE',
    'AMOUNT',
    'VALOR',
  ]));

  const net = parseNumber(firstNonEmpty(normalizedRow, [
    'NET',
    'VALOR LIQUIDO',
    'VALOR_LIQUIDO',
    'TOTAL LIQUIDO',
    'NETVALUE',
    'NETAMOUNT',
  ]));

  if (!month || !Number.isFinite(gross) || gross <= 0) {
    return null;
  }

  return {
    month,
    gross: round2(gross),
    net: Number.isFinite(net) ? round2(Math.max(0, net)) : null,
  };
};

const mapDetailedOfficialRow = normalizedRow => {
  const date = toIsoDate(firstNonEmpty(normalizedRow, [
    'ISSUEDATE',
    'DATE',
    'DATA',
    'DATA EMISSAO',
    'DATA DE EMISSAO',
    'EMISSIONDATE',
  ]));

  const documentNumber = String(firstNonEmpty(normalizedRow, [
    'DOCUMENTNUMBER',
    'DOCUMENTO',
    'NUMERO',
    'NUMERO NF',
    'NF',
    'NFSE',
    'NFS',
  ]) ?? '').trim();

  const companyName = String(firstNonEmpty(normalizedRow, [
    'COMPANYNAME',
    'EMPRESA',
    'NOME EMPRESA',
  ]) ?? '').trim();

  const gross = parseNumber(firstNonEmpty(normalizedRow, [
    'VALUE',
    'AMOUNT',
    'VALOR',
    'VALOR BRUTO',
    'VALOR_BRUTO',
    'TOTAL BRUTO',
  ]));

  const net = parseNumber(firstNonEmpty(normalizedRow, [
    'NETVALUE',
    'NETAMOUNT',
    'VALOR LIQUIDO',
    'VALOR_LIQUIDO',
    'TOTAL LIQUIDO',
  ]));

  const ir = parseNumber(firstNonEmpty(normalizedRow, ['IR']));
  const pis = parseNumber(firstNonEmpty(normalizedRow, ['PIS']));
  const inss = parseNumber(firstNonEmpty(normalizedRow, ['INSS']));
  const csll = parseNumber(firstNonEmpty(normalizedRow, ['CSLL']));
  const iss = parseNumber(firstNonEmpty(normalizedRow, ['ISS']));
  const cofins = parseNumber(firstNonEmpty(normalizedRow, ['COFINS']));
  const csrf = parseNumber(firstNonEmpty(normalizedRow, ['CSRF']));

  if (!date || !documentNumber || !Number.isFinite(gross) || gross <= 0) {
    return null;
  }

  const hasNet = Number.isFinite(net) && net >= 0;
  const hasTaxes = [ir, pis, inss, csll, iss, cofins, csrf].some(Number.isFinite);

  if (!hasNet && !hasTaxes) {
    return null;
  }

  return {
    date,
    documentNumber,
    companyName,
    gross: round2(gross),
    net: hasNet ? round2(Math.max(0, net)) : NaN,
    ir: Number.isFinite(ir) ? round2(ir) : null,
    pis: Number.isFinite(pis) ? round2(pis) : null,
    inss: Number.isFinite(inss) ? round2(inss) : null,
    csll: Number.isFinite(csll) ? round2(csll) : null,
    iss: Number.isFinite(iss) ? round2(iss) : null,
    cofins: Number.isFinite(cofins) ? round2(cofins) : null,
    csrf: Number.isFinite(csrf) ? round2(csrf) : null,
  };
};

const buildBaseIndex = items => {
  const byFull = new Map();
  const byDocDate = new Map();

  items.forEach((item, idx) => {
    const date = toIsoDate(item.issueDate ?? item.date ?? item.emissionDate ?? item.invoiceDate ?? item.documentIssueDate);
    const documentNumber = String(item.documentNumber ?? item.number ?? '').trim();
    const companyName = toUpperNoAccent(item.companyName ?? item.companyTradeName ?? '');
    const gross = parseNumber(item.value ?? item.amount ?? item.totalAmount);

    if (!date || !documentNumber || !Number.isFinite(gross) || gross <= 0) {
      return;
    }

    const grossKey = round2(Math.abs(gross)).toFixed(2);
    const fullKey = `${date}|${toUpperNoAccent(documentNumber)}|${companyName}|${grossKey}`;
    const docDateKey = `${date}|${toUpperNoAccent(documentNumber)}`;

    const candidate = { idx, gross: round2(Math.abs(gross)) };

    if (!byFull.has(fullKey)) byFull.set(fullKey, []);
    byFull.get(fullKey).push(candidate);

    if (!byDocDate.has(docDateKey)) byDocDate.set(docDateKey, []);
    byDocDate.get(docDateKey).push(candidate);
  });

  return { byFull, byDocDate };
};

const applyOfficialData = (items, officialRows) => {
  const { byFull, byDocDate } = buildBaseIndex(items);

  let matched = 0;
  let updatedNet = 0;
  let updatedTaxes = 0;
  let unmatched = 0;

  for (const row of officialRows) {
    const doc = toUpperNoAccent(row.documentNumber);
    const company = toUpperNoAccent(row.companyName);
    const grossKey = row.gross.toFixed(2);
    const fullKey = `${row.date}|${doc}|${company}|${grossKey}`;
    const fallbackFullKey = `${row.date}|${doc}||${grossKey}`;
    const docDateKey = `${row.date}|${doc}`;

    let candidates = byFull.get(fullKey) || byFull.get(fallbackFullKey) || [];

    if (candidates.length === 0) {
      candidates = byDocDate.get(docDateKey) || [];
    }

    if (candidates.length === 0) {
      unmatched += 1;
      continue;
    }

    const chosen = candidates
      .slice()
      .sort((a, b) => Math.abs(a.gross - row.gross) - Math.abs(b.gross - row.gross))[0];

    if (!chosen || Math.abs(chosen.gross - row.gross) > 1) {
      unmatched += 1;
      continue;
    }

    const target = items[chosen.idx];
    matched += 1;

    if (Number.isFinite(row.net)) {
      target.netValue = row.net;
      target.netAmount = row.net;
      updatedNet += 1;
    }

    const taxUpdates = [
      ['ir', row.ir],
      ['pis', row.pis],
      ['inss', row.inss],
      ['csll', row.csll],
      ['iss', row.iss],
      ['cofins', row.cofins],
      ['csrf', row.csrf],
    ];

    for (const [key, value] of taxUpdates) {
      if (Number.isFinite(value)) {
        target[key] = value;
        updatedTaxes += 1;
      }
    }

    target.officialLiquidSource = 'faturamento-oficial';
  }

  return { matched, unmatched, updatedNet, updatedTaxes };
};

const buildMonthlyPayload = (monthlyRows, detailedRows, sourceFile) => {
  const bucket = new Map();

  const push = row => {
    const month = row.month;
    if (!month) {
      return;
    }

    const current = bucket.get(month) || {
      month,
      gross: 0,
      net: 0,
      netRows: 0,
    };

    current.gross += Number(row.gross || 0);
    if (typeof row.net === 'number' && Number.isFinite(row.net)) {
      current.net += Number(row.net);
      current.netRows += 1;
    }

    bucket.set(month, current);
  };

  const sourceRows = monthlyRows.length > 0
    ? monthlyRows
    : detailedRows.map(row => ({
      month: row.date.slice(0, 7),
      gross: row.gross,
      net: Number.isFinite(row.net) ? row.net : null,
    }));

  sourceRows.forEach(push);

  return [...bucket.values()]
    .sort((a, b) => String(a.month).localeCompare(String(b.month)))
    .map(row => ({
      month: row.month,
      gross: round2(row.gross),
      net: row.netRows > 0 ? round2(row.net) : null,
      source: 'sienge-faturamento-oficial-import',
      sourceFile,
    }));
};

const main = () => {
  const inputFile = pickFile();
  const rawRows = loadOfficialRows(inputFile);
  const normalizedRows = rawRows.map(normalizeRowKeys);

  const monthlyRows = normalizedRows
    .map(mapMonthlyOfficialRow)
    .filter(Boolean);

  const detailedRows = normalizedRows
    .map(mapDetailedOfficialRow)
    .filter(Boolean);

  if (monthlyRows.length === 0 && detailedRows.length === 0) {
    throw new Error('Nenhuma linha valida foi encontrada no arquivo oficial (mensal ou detalhada).');
  }

  let detailedResult = {
    matched: 0,
    unmatched: 0,
    updatedNet: 0,
    updatedTaxes: 0,
  };

  if (detailedRows.length > 0) {
    const financePayload = JSON.parse(fs.readFileSync(financePaths[0], 'utf8'));
    const items = financePayload?.datasets?.contasReceberOperacional?.items;
    if (!Array.isArray(items)) {
      throw new Error('Dataset contasReceberOperacional nao encontrado em banco/Financeiro/financeiro.json');
    }

    detailedResult = applyOfficialData(items, detailedRows);

    const serialized = `${JSON.stringify(financePayload, null, 2)}\n`;
    for (const target of financePaths) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, serialized, 'utf8');
    }
  }

  const monthlyPayload = buildMonthlyPayload(monthlyRows, detailedRows, path.basename(inputFile));
  const monthlySerialized = `${JSON.stringify(monthlyPayload, null, 2)}\n`;
  for (const outputPath of officialMonthlyOutputPaths) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, monthlySerialized, 'utf8');
  }

  const audit = {
    importedAt: new Date().toISOString(),
    sourceFile: path.relative(cwd, inputFile),
    rawRows: rawRows.length,
    monthlyRows: monthlyRows.length,
    detailedRows: detailedRows.length,
    monthlyOutputRows: monthlyPayload.length,
    monthlyOutputFile: 'banco/Relatorio/receita-operacional-oficial-por-mes.json',
    ...detailedResult,
  };

  fs.mkdirSync(path.dirname(importAuditPath), { recursive: true });
  fs.writeFileSync(importAuditPath, `${JSON.stringify(audit, null, 2)}\n`, 'utf8');

  console.log(JSON.stringify(audit, null, 2));
};

main();
