import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const inputPath = path.resolve(repoRoot, 'public', 'banco', 'backup', 'Financeiro', 'Rfaturada', 'rfaturada-cache.json');
const markdownOutputPath = path.resolve(repoRoot, 'banco', 'Relatorio', 'RECEITA_OPER_01_2026_analitico.md');
const csvOutputPath = path.resolve(repoRoot, 'banco', 'Relatorio', 'RECEITA_OPER_01_2026_detalhe.csv');

const periodStart = new Date('2026-01-01T00:00:00.000Z');
const periodEnd = new Date('2026-01-31T23:59:59.999Z');

function parseDate(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(date) {
  if (!date) {
    return '';
  }

  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function getCandidateDate(entry) {
  const candidates = [
    ['issueDate', entry.issueDate],
    ['emissionDate', entry.emissionDate],
    ['invoiceDate', entry.invoiceDate],
    ['documentIssueDate', entry.documentIssueDate],
    ['date', entry.date],
    ['movementDate', entry.movementDate],
    ['accountingDate', entry.accountingDate],
    ['createdAt', entry.createdAt],
  ];

  for (const [fieldName, rawValue] of candidates) {
    const parsed = parseDate(rawValue);
    if (parsed) {
      return { fieldName, parsed };
    }
  }

  return { fieldName: '', parsed: null };
}

function getOrigins(entry) {
  const rawOrigins = entry.originsIds ?? entry.originsId ?? entry.originId ?? null;

  if (Array.isArray(rawOrigins)) {
    return rawOrigins.map(value => String(value).trim().toUpperCase()).filter(Boolean);
  }

  return String(rawOrigins ?? '')
    .split(',')
    .map(value => value.trim().toUpperCase())
    .filter(Boolean);
}

function getValueField(entry) {
  if (entry.value !== undefined && entry.value !== null) {
    return 'value';
  }

  if (entry.amount !== undefined && entry.amount !== null) {
    return 'amount';
  }

  return 'value';
}

function getAmount(entry) {
  return Math.abs(Number(entry.value ?? entry.amount ?? 0) || 0);
}

function isOperationalRevenueEntry(entry) {
  const selectionType = normalizeText(entry.selectionType);
  const selectionOk = selectionType === '' || selectionType === 'I';
  const origins = getOrigins(entry);
  const originOk = origins.length === 0 || origins.includes('CR');
  const type = normalizeText(entry.type ?? entry.statementType ?? entry.entryType ?? entry.movementType);
  const outflow = /(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE)/.test(type);
  const inflow = type === '' || /(ENTRADA|RECEITA|INCOME|CREDIT|CR[EÉ]DITO)/.test(type);
  const movementTag = normalizeText([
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
  ].map(value => String(value ?? '')).join(' '));
  const internalMovement = /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(movementTag);

  return selectionOk && originOk && inflow && !outflow && !internalMovement;
}

function escapeCsv(value) {
  const text = String(value ?? '');
  if (/[,\"\n\r;]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }

  return text;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const sourceItems = Array.isArray(raw.items) ? raw.items : [];

const rows = sourceItems
  .map(entry => {
    const candidateDate = getCandidateDate(entry);
    const selectionType = normalizeText(entry.selectionType);
    const origins = getOrigins(entry);
    const type = typeof entry.type === 'string' ? entry.type : String(entry.type ?? '');
    const documentNumber = typeof entry.documentNumber === 'string' ? entry.documentNumber : String(entry.documentNumber ?? '');
    const description = [entry.description, entry.history, entry.notes, entry.title]
      .filter(value => typeof value === 'string' && value.trim() !== '')
      .map(value => value.trim())
      .join(' | ');

    return {
      candidateDate,
      selectionType,
      origins,
      type,
      documentNumber,
      description,
      amount: getAmount(entry),
      valueField: getValueField(entry),
      raw: entry,
    };
  })
  .filter(row => {
    if (!row.candidateDate.parsed) {
      return false;
    }

    if (row.candidateDate.parsed < periodStart || row.candidateDate.parsed > periodEnd) {
      return false;
    }

    return isOperationalRevenueEntry(row.raw);
  })
  .sort((left, right) => {
    const leftDate = left.candidateDate.parsed?.getTime() ?? 0;
    const rightDate = right.candidateDate.parsed?.getTime() ?? 0;

    if (leftDate !== rightDate) {
      return leftDate - rightDate;
    }

    return left.documentNumber.localeCompare(right.documentNumber, 'pt-BR');
  })
  .map((row, index) => ({
    sequencia: index + 1,
    data: formatDate(row.candidateDate.parsed),
    campoData: row.candidateDate.fieldName,
    documento: row.documentNumber,
    descricao: row.description,
    tipo: row.type,
    valor: row.amount,
    valorFormatado: formatCurrency(row.amount),
    campoValor: row.valueField,
    selectionType: row.selectionType,
    originsIds: row.origins.join(', '),
  }));

const total = rows.reduce((sum, row) => sum + row.valor, 0);
const totalMi = total / 1_000_000;

const csvLines = [
  [
    'sequencia',
    'data',
    'campo_data',
    'documento',
    'descricao',
    'tipo',
    'valor_bruto_brl',
    'valor_campo',
    'selectionType',
    'originsIds',
  ].join(','),
  ...rows.map(row => [
    row.sequencia,
    row.data,
    row.campoData,
    row.documento,
    row.descricao,
    row.tipo,
    row.valor.toFixed(2),
    row.campoValor,
    row.selectionType,
    row.originsIds,
  ].map(escapeCsv).join(',')),
];

const markdownLines = [
  '# RECEITA OPER - 01/2026',
  '',
  '## Objetivo',
  'Validar, com rastreabilidade de origem, a Receita Operacional do periodo de 01/01/2026 a 01/31/2026.',
  '',
  '## Origem no Sienge',
  '- Caminho funcional: Financeiro > Contas a Receber > Relatorios > Contas a Receber',
  '- URL interna: #/common/page/4803',
  '- Endpoint de consulta: POST /sienge/CRC/findContasReceber.do',
  '- Filtro aplicado na regra atual: selectionType=I / originsIds=CR',
  '- Download automatizado: GET /api/rfaturada/data',
  '- Sincronizacao: POST /api/rfaturada/sync',
  '',
  '## Regra de calculo',
  '- Fonte do KPI: snapshot.financeiro.datasets.contasReceberOperacional.items',
  '- Fallback legado somente quando a base de Contas a Receber nao estiver disponivel.',
  '- Data usada: prioridade para issueDate, emissionDate, invoiceDate, documentIssueDate, date, movementDate, accountingDate e createdAt.',
  '- Soma usada: valor absoluto de value ou amount, em reais.',
  '- Formula final: Receita Operacional = soma dos itens validos no periodo.',
  '',
  '## Resultado validado',
  `- Periodo analisado: ${formatDate(periodStart)} a ${formatDate(periodEnd)}`,
  `- Quantidade de registros validos: ${rows.length}`,
  `- Total bruto validado: ${formatCurrency(total)}`,
  `- Total em milhoes para o KPI: ${totalMi.toFixed(6).replace('.', ',')} mi`,
  '',
  '## Leitura campo a campo',
  '- data: data de emissao usada no filtro do periodo.',
  '- campo_data: qual campo da origem forneceu a data valida.',
  '- documento: identificacao do documento/receita na origem.',
  '- descricao: descricao livre do lancamento, consolidada de description/history/notes/title quando disponivel.',
  '- tipo: classificacao textual usada no filtro de entrada/saida.',
  '- valor_bruto_brl: valor monetario utilizado no somatorio.',
  '- valor_campo: campo numerico que alimentou o valor bruto.',
  '- selectionType: precisa ser I ou vazio para entrar na regra atual.',
  '- originsIds: precisa conter CR ou estar vazio para entrar na regra atual.',
  '',
  '## Arquivo detalhado',
  `- CSV com o valor por valor: ${path.basename(csvOutputPath)}`,
  '',
  '## Observacao de auditoria',
  'Esse material foi montado para conferencia do financeiro, com o mesmo filtro e a mesma fonte que alimentam o KPI no aplicativo.',
  '',
].join('\n');

fs.mkdirSync(path.dirname(markdownOutputPath), { recursive: true });
fs.writeFileSync(markdownOutputPath, markdownLines, 'utf8');
fs.writeFileSync(csvOutputPath, `${csvLines.join('\n')}\n`, 'utf8');

console.log(JSON.stringify({
  inputPath,
  markdownOutputPath,
  csvOutputPath,
  rows: rows.length,
  total,
  totalMi,
}, null, 2));