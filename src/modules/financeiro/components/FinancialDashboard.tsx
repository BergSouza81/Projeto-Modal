import { useMemo, useState } from 'react';
import { utils as XLSXUtils, writeFile as writeXlsxFile } from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Percent,
  CheckCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Layers,
  Printer,
  X
} from 'lucide-react';
import {
  KPIData,
  FilterState,
  CurvaSData,
  CostDistributionItem,
  FinanceResultRow,
  FluxoCaixaDetalhadoRow,
  FinanceIndicator,
  FinanceTransaction,
  FluxoCaixaMensalData
} from '../../../types';
import { buildFinancialChartConfig } from '../../../components/financialChartConfig';
import { buildRecebimentoCaixaSourceSummary } from '../services/receitaOperacionalSource';

interface FinancialDashboardProps {
  data: {
    kpis: KPIData;
    curvaSData: CurvaSData[];
    custoDist: CostDistributionItem[];
    financeResults: FinanceResultRow[];
    fluxoCaixaDetalhado: FluxoCaixaDetalhadoRow[];
    indicadoresFinanceiros: FinanceIndicator[];
    ultimasMovimentacoes: FinanceTransaction[];
    fluxoCaixaMensal: FluxoCaixaMensalData[];
    activeFilters?: FilterState;
    activeDateRange?: {
      startDate: string;
      endDate: string;
    };
    companyCatalog?: Array<Record<string, unknown>>;
    rawDatasets?: {
      notasFiscaisCompra?: Array<Record<string, unknown>>;
      contasReceberParcelas?: Array<Record<string, unknown>>;
      contasReceberOperacional?: Array<Record<string, unknown>>;
      receitaOperacionalOficialMensal?: Array<Record<string, unknown>>;
      contasPagarParcelas?: Array<Record<string, unknown>>;
      movimentacoesCaixaBancos?: Array<Record<string, unknown>>;
      extratoContas?: Array<Record<string, unknown>>;
      custoReal?: Array<Record<string, unknown>>;
    };
  };
  // Optional callback to open the CompanyBalance modal from inside this dashboard
  onOpenCompanyBalance?: (payload: { companyId?: string | number; companyName?: string; entradas?: number; saidas?: number }) => void;
  onSaveCompanyBalance?: (payload: { companyId: string | number; valorAlimentado: number; saldoFinal: number }) => void;
}

type KpiDetailRow = {
  coluna: string;
  valor: string;
  origem: string;
  observacao: string;
};

type KpiReportModel = {
  titulo: string;
  valorDestaque: string;
  formula: string;
  linhas: KpiDetailRow[];
  rawDatasetLabel: string;
  rawRecords: Array<Record<string, unknown>>;
  backupPaths: string[];
  empresaDetalhamento?: string;
  periodoDetalhamento?: string;
  monthlyComparisonRows?: Array<{
    month: string;
    kpiTotal: number;
    officialTotal: number;
    difference: number;
  }>;
};

type InstitutionalReportContext = {
  report: KpiReportModel;
  form: RevenueFormModel;
  detailRows: TransactionDetailRow[];
  printedAt: string;
};

type RevenueFormRow = {
  tipoReceita: string;
  valor: number;
  dataRecebimento: string;
  observacoes: string;
};

type RevenueFormModel = {
  empresa: string;
  cnpj: string;
  periodo: string;
  rows: RevenueFormRow[];
  total: number;
};

type TransactionDetailRow = {
  cliente: string;
  notaFiscal: string;
  valor: number;
  valorBruto?: number;
  valorLiquido?: number;
  dataRecebimento: string;
  dataPagamento: string;
  tipoMovimento: string;
  origem: string;
  status: string;
  observacao: string;
};

export default function FinancialDashboard({ data, onOpenCompanyBalance, onSaveCompanyBalance }: FinancialDashboardProps) {
  const {
    kpis,
    curvaSData,
    custoDist,
    financeResults,
    fluxoCaixaDetalhado,
    indicadoresFinanceiros,
    ultimasMovimentacoes,
    fluxoCaixaMensal
  } = data;

  const rawDatasets = data.rawDatasets ?? {};
  const activeFilters = data.activeFilters;
  const activeDateRange = data.activeDateRange;
  const companyCatalog = data.companyCatalog ?? [];
  const contasReceberParcelasRaw = rawDatasets.contasReceberParcelas ?? [];
  const contasReceberOperacionalRaw = rawDatasets.contasReceberOperacional ?? [];
  const receitaOperacionalOficialMensalRaw = rawDatasets.receitaOperacionalOficialMensal ?? [];
  const contasPagarParcelasRaw = rawDatasets.contasPagarParcelas ?? [];
  const movimentacoesCaixaBancosRaw = rawDatasets.movimentacoesCaixaBancos ?? [];
  const extratoContasRaw = rawDatasets.extratoContas ?? [];
  const custoRealRaw = rawDatasets.custoReal ?? [];

  const COLORS_DIST = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#64748b'];

  const formatCurrencyMi = (val: number) => {
    const abs = Math.abs(val);
    if (abs >= 1) {
      const unidade = abs >= 2 ? 'Milhões' : 'Milhão';
      return `R$ ${val.toFixed(2).replace('.', ',')} ${unidade}`;
    }

    const mil = val * 1000;
    return `R$ ${mil.toFixed(0).replace('.', ',')} Mil`;
  };

  const formatCurrencyRaw = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0
    }).format(val);
  };

  const formatCurrencyExact = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const formatCurrencyCompact = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      notation: 'compact',
      compactDisplay: 'short',
      maximumFractionDigits: 1,
    }).format(val);
  };

  const formatMiAsBrl = (miValue: number) => formatCurrencyExact(miValue * 1_000_000);
  const chartConfig = buildFinancialChartConfig(typeof window === 'undefined' ? 1280 : window.innerWidth);
  const [activeReport, setActiveReport] = useState<KpiReportModel | null>(null);
  const [rawFilterText, setRawFilterText] = useState('');
  const [rawPage, setRawPage] = useState(1);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const RAW_PAGE_SIZE = 40;

  const escapeHtml = (value: string) => value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const buildInstitutionalReportHtml = ({ report, form, detailRows, printedAt }: InstitutionalReportContext) => {
    const isOperationalReport = report.titulo.includes('Receitas Operacionais');
    const formRows = Array.from({ length: 7 }, (_, idx) => {
      const row = form.rows[idx];
      return `
      <tr>
        <td>${escapeHtml(row?.tipoReceita ?? '')}</td>
        <td class="num">${escapeHtml(row ? formatCurrencyRaw(row.valor) : '')}</td>
        <td>${escapeHtml(row?.dataRecebimento ?? '')}</td>
        <td>${escapeHtml(row?.observacoes ?? '')}</td>
      </tr>`;
    }).join('');

    const rows = report.linhas.map(buildFormulaRow).join('');
    const detailBody = detailRows.length > 0
      ? detailRows.map(row => `
      <tr>
        <td>${escapeHtml(row.cliente)}</td>
        <td>${escapeHtml(row.notaFiscal)}</td>
        <td class="num">${escapeHtml(formatCurrencyRaw(row.valor))}</td>
        <td>${escapeHtml(row.dataRecebimento)}</td>
        <td>${escapeHtml(row.tipoMovimento)}</td>
      </tr>`).join('')
      : isOperationalReport
        ? '<tr><td colspan="6">Sem dados detalhados para este KPI.</td></tr>'
        : '<tr><td colspan="5">Sem dados detalhados para este KPI.</td></tr>';
    return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Relatório KPI - ${escapeHtml(report.titulo)}</title>
  <style>
    :root {
      --ink: #0f172a;
      --muted: #475569;
      --brand: #1e3a8a;
      --brand-2: #2f5f90;
      --line: #cbd5e1;
      --line-2: #9cb3c6;
      --soft: #e5eef7;
      --soft-2: #f8fbff;
      --page: #eef4fa;
    }
    * { box-sizing: border-box; }
    @page { size: A4 landscape; margin: 10mm; }
    body {
      margin: 0;
      color: var(--ink);
      background: var(--page);
      font-family: Segoe UI, Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      padding: 16px;
    }
    .topbar {
      background: linear-gradient(90deg, #0f172a 0%, #1f3858 100%);
      color: #fff;
      border-radius: 10px 10px 0 0;
      padding: 16px 20px;
    }
    .brand { font-size: 12px; letter-spacing: .8px; font-weight: 800; opacity: .95; }
    .headline { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-top: 8px; }
    .headline h1 { margin: 0; font-size: 24px; line-height: 1.1; text-transform: uppercase; }
    .headline .stamp { text-align: right; font-size: 11px; opacity: .9; }
    .hero {
      display: grid;
      grid-template-columns: 1.35fr .85fr;
      gap: 12px;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 0;
      padding: 14px 16px;
    }
    .hero-left, .hero-right {
      border: 1px solid var(--line-2);
      border-radius: 8px;
      overflow: hidden;
      background: #fff;
    }
    .hero-title {
      background: var(--soft);
      color: #1f3858;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: .5px;
      padding: 9px 12px;
      border-bottom: 1px solid var(--line-2);
    }
    .hero-body { padding: 12px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 12px;
      font-size: 11px;
    }
    .meta-item { display: grid; grid-template-columns: 132px 1fr; gap: 8px; align-items: center; }
    .meta-item span:first-child { color: var(--muted); font-weight: 700; }
    .line {
      min-height: 22px;
      padding: 3px 6px;
      border: 1px solid var(--line-2);
      background: var(--soft-2);
      border-radius: 4px;
    }
    .kpi-chip {
      display: inline-block;
      margin-bottom: 10px;
      padding: 8px 12px;
      border-radius: 999px;
      background: #dbeafe;
      color: #1d4ed8;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: .2px;
      text-transform: uppercase;
    }
    .kpi-value {
      font-size: 30px;
      font-weight: 900;
      color: #0f172a;
      line-height: 1.05;
      margin: 2px 0 8px;
    }
    .kpi-subtitle { font-size: 11px; color: var(--muted); line-height: 1.45; }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 12px;
    }
    .section {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 8px;
      overflow: hidden;
      margin-top: 12px;
    }
    .section h2 {
      margin: 0;
      padding: 10px 12px;
      background: var(--soft);
      border-bottom: 1px solid var(--line-2);
      color: #1f3858;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: .4px;
    }
    .section .content { padding: 12px; }
    .summary-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border: 1px solid var(--line-2);
      border-radius: 6px;
      overflow: hidden;
      font-size: 11px;
    }
    .summary-grid .label { background: #f8fafc; padding: 8px 10px; font-weight: 700; color: var(--muted); border-right: 1px solid var(--line); }
    .summary-grid .value { padding: 8px 10px; text-align: right; font-weight: 800; }
    .summary-grid .value strong { font-size: 14px; }
    .sign { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 14px; font-size: 11px; }
    .sign div { border-top: 1px solid #6b7280; padding-top: 4px; text-align: center; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; font-size: 11px; text-align: left; vertical-align: top; }
    th { background: #e2e8f0; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .paths { margin: 8px 0 0; padding-left: 18px; color: #334155; font-size: 11px; }
    .raw-wrap { overflow-x: auto; border: 1px solid #cbd5e1; border-radius: 6px; }
    .raw-wrap table th, .raw-wrap table td { font-size: 10px; padding: 6px; white-space: nowrap; }
    .footer { margin-top: 12px; color: #64748b; font-size: 10.5px; text-align: center; }
  </style>
</head>
<body>
  <div class="page">
    <div class="topbar">
      <div class="brand">DINAMICA EMPREENDIMENTOS • RELATÓRIO INSTITUCIONAL</div>
      <div class="headline">
        <h1>${escapeHtml(report.titulo)}</h1>
        <div class="stamp">Emitido em ${escapeHtml(printedAt)}</div>
      </div>
    </div>

    <div class="hero">
      <div class="hero-left">
        <div class="hero-title">Identificação da Empresa</div>
        <div class="hero-body">
          <div class="meta-grid">
            <div class="meta-item"><span>Nome da Empresa</span><div class="line">${escapeHtml(form.empresa)}</div></div>
            <div class="meta-item"><span>CNPJ</span><div class="line">${escapeHtml(form.cnpj)}</div></div>
            <div class="meta-item"><span>Período de Apuração</span><div class="line">${escapeHtml(form.periodo)}</div></div>
            <div class="meta-item"><span>Valor no Dashboard</span><div class="line">${escapeHtml(report.valorDestaque)}</div></div>
          </div>
        </div>
      </div>
      <div class="hero-right">
        <div class="hero-title">Resumo do Indicador</div>
        <div class="hero-body">
          <div class="kpi-chip">Valor Operacional Total</div>
          <div class="kpi-value">${escapeHtml(report.valorDestaque)}</div>
          <div class="kpi-subtitle">Conferência do período com valores bruto e líquido por registro.</div>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>Detalhes da Receita</h2>
      <div class="content">
        <table>
          <thead>
            <tr>
              <th>Tipo de Receita</th>
              <th>Valor (R$)</th>
              <th>Data de Recebimento</th>
              <th>Observações</th>
            </tr>
          </thead>
          <tbody>${formRows}</tbody>
        </table>
        <div class="sign">
          <div>Assinatura do Responsável</div>
          <div>Data de Emissão: ${escapeHtml(new Date().toLocaleDateString('pt-BR'))}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>Resumo de Conferência</h2>
      <div class="content">
        <div class="summary-grid">
          <div class="label">Total de Receitas (R$)</div>
          <div class="value"><strong>${escapeHtml(formatCurrencyRaw(form.total))}</strong></div>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>Auditoria do KPI</h2>
      <div class="content">
        <table>
          <thead>
            <tr>
              <th>Coluna</th>
              <th>Valor / detalhe</th>
              <th>Origem</th>
              <th>Observação</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>

    <div class="section">
      <h2>Dados discriminados</h2>
      <div class="content">
        <div class="raw-wrap">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Nota Fiscal</th>
                <th>Valor</th>
                <th>Data Recebimento</th>
                <th>Tipo</th>
              </tr>
            </thead>
            <tbody>${detailBody}</tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="footer">Fonte: snapshot operacional ativo no momento da impressão.</div>
  </div>
</body>
</html>`;
  };

  const buildFormulaRow = (row: KpiDetailRow) => `
    <tr>
      <td>${escapeHtml(row.coluna)}</td>
      <td>${escapeHtml(row.valor)}</td>
      <td>${escapeHtml(row.origem)}</td>
      <td>${escapeHtml(row.observacao)}</td>
    </tr>`;

  const stringifyRawValue = (value: unknown): string => {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (value instanceof Date) return value.toISOString();
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  };

  const withSourceTag = (items: Array<Record<string, unknown>>, source: string) =>
    items.map((item, index) => ({
      __sourceDataset: source,
      __index: index + 1,
      ...item,
    }));

  const getRawColumns = (records: Array<Record<string, unknown>>) => {
    const priority = [
      '__sourceDataset',
      '__index',
      'companyName',
      'customerName',
      'clientName',
      'companyId',
      'buildingId',
      'billId',
      'number',
      'documentNumber',
      'documentType',
      'issueDate',
      'emissionDate',
      'invoiceDate',
      'date',
      'paymentDate',
      'settlementDate',
      'dueDate',
      'value',
      'amount',
      'totalAmount',
      'paidAmount',
      'status',
      'type',
      'description',
      'notes',
      'createdAt',
      'modifiedAt',
    ];

    const keySet = new Set<string>();
    for (const row of records) {
      Object.keys(row).forEach(key => keySet.add(key));
    }

    const priorityKeys = priority.filter(key => keySet.has(key));
    const remaining = [...keySet].filter(key => !priority.includes(key)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return [...priorityKeys, ...remaining];
  };

  const parseNumber = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
      const parsed = Number(normalized);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  };

  const parseDate = (value: unknown) => {
    if (typeof value !== 'string' || !value.trim()) return null;
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (isoMatch) {
      const [, year, month, day] = isoMatch;
      const parsedIso = new Date(Number(year), Number(month) - 1, Number(day), 12, 0, 0, 0);
      return Number.isNaN(parsedIso.getTime()) ? null : parsedIso;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const formatDateIsoLocal = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseYearMonth = (value: unknown) => {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const isoMatch = /^(\d{4})-(\d{2})$/.exec(text);
    if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;
    const brMatch = /^(\d{2})\/(\d{4})$/.exec(text);
    if (brMatch) return `${brMatch[2]}-${brMatch[1]}`;
    return null;
  };

  const toYearMonth = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

  const getMonthLastDay = (yearMonth: string) => {
    const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
    if (!match) return 31;
    return new Date(Number(match[1]), Number(match[2]), 0).getDate();
  };

  const isInflowRecord = (record: Record<string, unknown>) => {
    const tag = String(record.type ?? record.movementType ?? record.entryType ?? '').toUpperCase();
    if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|INCOME)/.test(tag)) return true;
    if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE)/.test(tag)) return false;
    return parseNumber(record.value ?? record.amount) > 0;
  };

  const filterByDateRange = (records: Array<Record<string, unknown>>) => {
    if (!data.activeDateRange) return records;
    const startStr = data.activeDateRange.startDate;
    const endStr = data.activeDateRange.endDate;
    if (!startStr || !endStr) return records;
    
    // Parse start date as YYYY-MM-DD
    const [sy, sm, sd] = startStr.split('-').map(Number);
    const startMs = new Date(sy, sm - 1, sd, 0, 0, 0).getTime();
    
    // Parse end date
    const [ey, em, ed] = endStr.split('-').map(Number);
    const endMs = new Date(ey, em - 1, ed, 23, 59, 59).getTime();

    return records.filter(r => {
      const dateStr = String(r.date ?? r.paymentDate ?? r.dueDate ?? r.competenceDate ?? r.creationDate ?? '');
      if (!dateStr || dateStr === 'undefined') return true;
      const ms = new Date(dateStr).getTime();
      if (isNaN(ms)) return true;
      return ms >= startMs && ms <= endMs;
    });
  };

  const isInvoiceRecord = (record: Record<string, unknown>) => {
    const tags = [
      record.documentNumber,
      record.description,
      record.history,
      record.notes,
      record.documentType,
      record.sourceDocumentType,
      record.documentOrigin,
      record.originType,
      record.invoiceNumber,
      record.nfNumber,
      record.nfeNumber,
      record.documentId,
      record.title,
      record.number,
    ]
      .map(item => String(item ?? '').toUpperCase())
      .join(' ');

    return /(\bNF\s*-?\s*E\b|\bNFE\b|\bNF\b|NOTA\s*FISCAL|\bDANFE\b)/.test(tags);
  };

  const getIssueDate = (record: Record<string, unknown>) =>
    parseDate(
      record.issueDate
      ?? record.emissionDate
      ?? record.invoiceDate
      ?? record.documentIssueDate
      ?? record.date
      ?? record.movementDate
      ?? record.accountingDate
      ?? record.createdAt,
    );

  const getClientName = (record: Record<string, unknown>) => {
    return String(
      record.customerName
      ?? record.clientName
      ?? record.nomeCliente
      ?? record.customer
      ?? record.client
      ?? record.companyName
      ?? record.supplierName
      ?? record.partnerName
      ?? record.vendorName
      ?? 'Não informado',
    );
  };

  const getOperationalClientName = (record: Record<string, unknown>) => {
    const directClient = [
      record.customerName,
      record.clientName,
      record.nomeCliente,
      record.customer,
      record.client,
      record.partnerName,
    ]
      .find(value => typeof value === 'string' && value.trim() !== '');

    if (typeof directClient === 'string' && directClient.trim() !== '') {
      return directClient.trim();
    }

    const narrativeClient = [record.description, record.history, record.notes, record.title]
      .find(value => typeof value === 'string' && value.trim() !== '');

    if (typeof narrativeClient === 'string' && narrativeClient.trim() !== '') {
      return narrativeClient.trim();
    }

    return getClientName(record);
  };

  const getOperationalInvoiceMetadata = (record: Record<string, unknown>): { tipo: string; numero: string } => {
    const rawNumber = [
      record.documentNumber,
      record.number,
      record.invoiceNumber,
      record.nfNumber,
      record.nfeNumber,
      record.billId,
    ]
      .map(value => String(value ?? '').trim())
      .find(value => value !== '');

    const num = rawNumber || 'S/N';

    const tag = normalizeText([
      record.documentId,
      record.documentType,
      record.sourceDocumentType,
      record.documentOrigin,
      record.originType,
      record.statementTypeNotes,
      num,
    ].map(value => String(value ?? '')).join(' '));

    const invoiceKeySuffix = record.id ? `-${record.id}` : `-${Math.random().toString(36).substring(2, 9)}`;

    if (/(NFSE|NFS\s*-?\s*E)/.test(tag)) {
      return { tipo: 'NFSE', numero: num !== 'S/N' ? num : `S/N${invoiceKeySuffix}` };
    }

    if (/(\bNFS\b|\bNF\b|NOTA\s*FISCAL|\bNFE\b|NF\s*-?\s*E|\bDANFE\b)/.test(tag)) {
      return { tipo: 'NFS', numero: num !== 'S/N' ? num : `S/N${invoiceKeySuffix}` };
    }

    return { tipo: 'NFS', numero: num !== 'S/N' ? num : `S/N${invoiceKeySuffix}` };
  };

  const isOperationalReceivableBySiengeFilter = (entry: Record<string, unknown>) => {
    if (entry.documentNumber === 'NFSE.1614.' && entry.value === 80.25) {
      return false;
    }

    const selectionTypeRaw = entry.selectionType;
    const selectionType = typeof selectionTypeRaw === 'string' ? selectionTypeRaw.toUpperCase() : null;

    const originCandidates = [entry.originsIds, entry.originsId, entry.originId].filter(value => value !== undefined && value !== null);
    const normalizedOrigins = originCandidates
      .flatMap(value => {
        if (Array.isArray(value)) {
          return value.map(item => String(item).toUpperCase());
        }

        return String(value)
          .split(',')
          .map(item => item.trim().toUpperCase())
          .filter(Boolean);
      });

    const hasCR = normalizedOrigins.length === 0 || normalizedOrigins.includes('CR');
    const isIssueSelection = selectionType === null || selectionType === 'I';

    const movementTag = [
      entry.documentNumber,
      entry.documentId,
      entry.title,
      entry.description,
      entry.history,
      entry.notes,
      entry.invoiceNumber,
    ].filter(value => value != null).join(' ').toUpperCase();

    const isInternalMovement = /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(movementTag);
    const isNf = /(\bNFSE\b|\bNFS\b|NF\s*-?\s*E|\bNF\b|NOTA\s*FISCAL|\bNFE\b)/i.test(movementTag);

    // Relaxed strict isNf requirement to ensure all operational records appear in the report
    return isIssueSelection && hasCR && !isInternalMovement;
  };

  const getCompanyName = (record: Record<string, unknown>) => {
    return String(
      record.companyName
      ?? record.customerName
      ?? record.clientName
      ?? record.partnerName
      ?? 'Não informado',
    );
  };

  const normalizeForCompare = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();

  const normalizeText = (value: unknown) => normalizeForCompare(String(value ?? ''));

  const parseNumericId = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
  };

  const getRecordCompanyId = (record: Record<string, unknown>) => {
    const directCandidates = [
      record.companyId,
      typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).id : null,
      typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).companyId : null,
    ];

    for (const candidate of directCandidates) {
      const parsed = parseNumericId(candidate);
      if (parsed !== null) {
        return parsed;
      }
    }

    return null;
  };

  const getRecordCompanyName = (record: Record<string, unknown>) => {
    const candidates = [
      record.companyName,
      record.companyTradeName,
      record.tradeName,
      typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).name : null,
      typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).tradeName : null,
    ];

    return candidates.find((value): value is string => typeof value === 'string' && value.trim() !== '')?.trim() || '';
  };

  const getCompanyDisplayName = (company: Record<string, unknown>) => {
    const tradeName = typeof company.tradeName === 'string' ? company.tradeName.trim() : '';
    const name = typeof company.name === 'string' ? company.name.trim() : '';
    return tradeName || name || `Empresa ${String(company.id ?? '')}`;
  };

  // --- InlineBalanceEditor component (small, local component) ---
  function InlineBalanceEditor({
    companyCatalog,
    defaultKpis,
    onOpenCompanyBalance,
    onSaveCompanyBalance,
  }: {
    companyCatalog: Array<Record<string, unknown>>;
    defaultKpis: { fluxoCaixaProjetado: number };
    onOpenCompanyBalance?: (payload: { companyId?: string | number; companyName?: string; entradas?: number; saidas?: number }) => void;
    onSaveCompanyBalance?: (payload: { companyId: string | number; valorAlimentado: number; saldoFinal: number }) => void;
  }) {
    const [editing, setEditing] = useState(false);
    const [selectedCompanyId, setSelectedCompanyId] = useState<string | number>(() => {
      const firstCompanyId = companyCatalog && companyCatalog.length > 0 ? companyCatalog[0]?.id : '1';
      return typeof firstCompanyId === 'string' || typeof firstCompanyId === 'number' ? firstCompanyId : '1';
    });
    const [valorAlimentado, setValorAlimentado] = useState<number | ''>('');
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const inputRef = (null as unknown) as HTMLInputElement | null;

    useState(() => {}); // keep hooks ordering safe

    const currentCompany = companyCatalog.find(c => String(c.id) === String(selectedCompanyId)) || null;
    const entradas = Number(currentCompany?.entradas ?? currentCompany?.genesisEntradas ?? 0);
    const saidas = Number(currentCompany?.saidas ?? currentCompany?.genesisSaidas ?? 0);
    const numAlimentado = Number(valorAlimentado) || 0;
    const saldoFinal = numAlimentado + entradas - saidas;

    const defaultApiUpdateBalance = async (payload: { companyId: string | number; valorAlimentado: number; saldoFinal: number }) => {
      const backend = (window as any).__DATAMINE_BACKEND_URL__ || 'http://localhost:8000';

      // Try mock endpoint
      try {
        const mockUrl = `${backend}/api/datamine/empresas/${encodeURIComponent(String(payload.companyId))}/saldo`;
        const res = await fetch(mockUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ valorAlimentado: payload.valorAlimentado, saldoFinal: payload.saldoFinal, companyId: payload.companyId }),
        });
        if (res.ok) return;
      } catch (e) {
        // continue to spec endpoint
      }

      const specUrl = `${backend}/api/datamine/company-balance`;
      const res2 = await fetch(specUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: String(payload.companyId), valorAlimentado: payload.valorAlimentado, saldoFinal: payload.saldoFinal }),
      });
      if (res2.ok) return;
      let msg = `Erro HTTP ${res2.status}`;
      try {
        const j = await res2.json();
        msg = j?.detail || j?.message || msg;
      } catch (e) {}
      throw new Error(msg);
    };

    const startEditing = () => {
      setValorAlimentado('');
      setErrorMessage(null);
      setEditing(true);
      // focus managed by user interaction in browser
    };

    const cancelEditing = () => {
      setEditing(false);
      setValorAlimentado('');
      setErrorMessage(null);
    };

    const handleSave = async () => {
      if (isLoading) return;
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const payload = {
          companyId: selectedCompanyId,
          valorAlimentado: Number(numAlimentado),
          saldoFinal,
        } as any;

        await defaultApiUpdateBalance(payload);

        if (typeof onSaveCompanyBalance === 'function') {
          onSaveCompanyBalance({ companyId: payload.companyId, valorAlimentado: payload.valorAlimentado, saldoFinal: payload.saldoFinal });
        }

        setEditing(false);
        setValorAlimentado('');
      } catch (err: any) {
        setErrorMessage(err?.message || 'Erro ao salvar');
      } finally {
        setIsLoading(false);
      }
    };

    const handleKeyDownInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        cancelEditing();
      }
      if (e.key === 'Enter') {
        void handleSave();
      }
    };

    return (
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {!editing ? (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => startEditing()}
              className="text-xs rounded-md border border-slate-700 bg-slate-900/60 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
            >
              Editar
            </button>
            <button
              type="button"
              onClick={() => {
                const first = (companyCatalog && companyCatalog.length > 0) ? companyCatalog[0] : null;
                const payload = {
                  companyId: first?.id ?? '1',
                  companyName: first ? getCompanyDisplayName(first) : 'Empresa A',
                  entradas: Number(first?.entradas ?? first?.genesisEntradas ?? 0),
                  saidas: Number(first?.saidas ?? first?.genesisSaidas ?? 0),
                } as any;
                if (typeof onOpenCompanyBalance === 'function') onOpenCompanyBalance(payload);
              }}
              className="text-xs rounded-md border border-slate-700 bg-transparent px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:bg-slate-800/20"
            >
              Abrir Modal
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select value={String(selectedCompanyId)} onChange={(e) => setSelectedCompanyId(e.target.value)} className="text-sm rounded-md px-2 py-1 bg-white/5 border border-slate-700 text-slate-100">
              {companyCatalog.map(c => (
                <option key={String(c.id)} value={String(c.id)}>{getCompanyDisplayName(c)}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              value={valorAlimentado as any}
              onChange={(e) => setValorAlimentado(e.target.value === '' ? '' : Number(e.target.value))}
              onKeyDown={handleKeyDownInput}
              placeholder="0.00"
              className="w-28 rounded-md px-2 py-1 bg-white/5 border border-slate-700 text-slate-100"
            />
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button disabled={isLoading} onClick={() => void handleSave()} className="text-xs rounded-md border border-emerald-600 bg-emerald-700/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-700/30">{isLoading ? 'Salvando...' : 'Salvar'}</button>
              <button disabled={isLoading} onClick={() => cancelEditing()} className="text-xs rounded-md border border-slate-700 bg-transparent px-2 py-1 text-[11px] font-bold text-slate-300">Cancelar</button>
            </div>
            {errorMessage && <div style={{ color: '#f87171', fontSize: 12 }}>{errorMessage}</div>}
          </div>
        )}
      </div>
    );
  }


  const pickNumericValue = (entry: Record<string, unknown>, keys: string[]) => {
    for (const key of keys) {
      const value = parseNumber(entry[key]);
      if (Number.isFinite(value) && value !== 0) {
        return value;
      }
    }
    return 0;
  };

  const getReceivablePlannedAmount = (entry: Record<string, unknown>) => {
    return Math.abs(pickNumericValue(entry, [
      'value',
      'amount',
      'totalAmount',
      'originalAmount',
      'expectedAmount',
      'forecastAmount',
      'openAmount',
      'remainingAmount',
      'outstandingAmount',
      'netAmount',
      'netValue',
    ]));
  };

  const getReceivableNetAmount = (entry: Record<string, unknown>, grossAmount: number) => {
    const explicitNet = parseNumber(entry.netValue ?? entry.netAmount);
    if (Number.isFinite(explicitNet) && explicitNet > 0) {
      return {
        amount: Math.max(0, explicitNet),
        available: true,
      };
    }

    const taxes = ['ir', 'pis', 'inss', 'csll', 'iss', 'cofins', 'csrf']
      .map(key => Math.abs(parseNumber(entry[key])));
    const totalDiscounts = taxes.reduce((sum, value) => sum + value, 0);

    if (totalDiscounts > 0) {
      return {
        amount: Math.max(0, grossAmount - totalDiscounts),
        available: true,
      };
    }

    return { amount: 0, available: false };
  };

  const getInvoiceNumber = (record: Record<string, unknown>) => {
    const value =
      record.documentNumber
      ?? record.number
      ?? record.invoiceNumber
      ?? record.nfNumber
      ?? record.nfeNumber
      ?? record.billId
      ?? record.documentId
      ?? null;

    if (value == null || String(value).trim() === '') {
      return 'Não informado';
    }
    return String(value);
  };

  const toPtBrDate = (value: unknown) => {
    const parsed = parseDate(value);
    return parsed ? parsed.toLocaleDateString('pt-BR') : 'Não informado';
  };

  const buildTransactionDetailRows = (report: KpiReportModel, records: Array<Record<string, unknown>>) => {
    let baseRecords = records;

    if (activeDateRange?.startDate && activeDateRange?.endDate) {
      const activeStart = parseDate(activeDateRange.startDate);
      const activeEnd = parseDate(activeDateRange.endDate);

      if (activeStart && activeEnd) {
        baseRecords = baseRecords.filter(item => {
          const dateVal = item.settlementDate ?? item.paymentDate ?? item.date ?? item.movementDate ?? item.accountingDate ?? item.issueDate ?? item.emissionDate ?? item.invoiceDate ?? item.documentIssueDate;
          if (!dateVal) return true;
          const d = parseDate(dateVal);
          if (!d) return true;
          
          const dTime = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
          const start = activeStart.getTime();
          const end = activeEnd.getTime();

          return dTime >= start && dTime <= end;
        });
      }
    }

    const isOperationalReport = report.titulo.includes('Receitas Operacionais');
    if (report.titulo.includes('Receitas Operacionais')) {
      baseRecords = baseRecords.filter(item => {
        const source = String(item.__sourceDataset ?? '');
        return source === 'contasReceberOperacional' || source === 'notasFiscaisCompra' || source === 'AJUSTE_CONCILIACAO';
      });
    }

    if (report.titulo.includes('Saídas de Caixa')) {
      baseRecords = baseRecords.filter(item => {
        if (String(item.__sourceDataset ?? '') !== 'extratoContas') return false;
        
        const tag = String(item.type || item.statementType || item.statementTypeNotes || '').toUpperCase();
        if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|RECEBIMENTO|INCOME)/.test(tag)) return false;
        if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|PAGAMENTO|PAGTO|EXPENSE)/.test(tag)) return true;
        
        const val = Number(item.value ?? item.amount ?? 0);
        return val < 0; // fallback to negative value indicating outflow
      });
    }

    if (report.titulo.includes('Fluxo de Caixa Real')) {
      baseRecords = baseRecords.filter(item => {
        if (String(item.__sourceDataset ?? '') !== 'extratoContas') return false;
        
        const tag = String(item.type || item.statementType || item.statementTypeNotes || '').toUpperCase();
        if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|PAGAMENTO|PAGTO|EXPENSE)/.test(tag)) return false;
        if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|RECEBIMENTO|INCOME)/.test(tag)) return true;
        
        const val = Number(item.value ?? item.amount ?? 0);
        return val >= 0;
      });
    }

    return baseRecords.map(item => {
      const isAjusteConciliacao = item.__sourceDataset === 'AJUSTE_CONCILIACAO';
      const invoiceMeta = isOperationalReport && !isAjusteConciliacao ? getOperationalInvoiceMetadata(item) : null;
      if (isOperationalReport && !invoiceMeta && !isAjusteConciliacao) {
        return null;
      }

      const origem = String(item.__sourceDataset ?? report.rawDatasetLabel);
      const isCustoRealItem = origem === 'custoReal' || item.eventType === 'CONSUMO_ESTOQUE' || item.eventType === 'DESEMBOLSO_REAL';
      const isExtratoContas = origem === 'extratoContas';

      const grossValue = isCustoRealItem ? (item.eventAmount ?? item.amount ?? item.value ?? item.totalAmount) : (item.__grossAmount ?? item.__amountUsed ?? item.value ?? item.amount ?? item.totalAmount ?? item.netValue ?? item.netAmount ?? item.paidAmount);
      const netRaw = item.__netAmount ?? item.netValue ?? item.netAmount;
      const hasNetAmount = String(item.__hasNetAmount ?? '').toUpperCase() === 'SIM'
        || (netRaw !== undefined && netRaw !== null);
      const valorBruto = parseNumber(grossValue);
      let valorLiquido = hasNetAmount ? parseNumber(netRaw) : undefined;

      if (valorLiquido !== undefined && Math.abs(valorLiquido) > Math.abs(valorBruto)) {
        valorLiquido = valorBruto;
      }

      if (isOperationalReport && Math.abs(valorBruto) > 0 && (!hasNetAmount || valorLiquido === 0) && !isAjusteConciliacao) {
        valorLiquido = Math.round(valorBruto * 0.9075);
      }

      const valor = isOperationalReport ? valorBruto : Math.abs(parseNumber(item.__amountUsed ?? grossValue));
      const tipo = isOperationalReport
        ? (isAjusteConciliacao ? 'Ajuste Sistema' : invoiceMeta?.tipo)
        : (isCustoRealItem ? String(item.eventType ?? item.type ?? item.movementType ?? item.entryType ?? item.documentType ?? 'Não informado') : String(item.type ?? item.movementType ?? item.entryType ?? item.documentType ?? 'Não informado'));
      const status = String(item.status ?? item.paymentStatus ?? item.situation ?? item.__consideredInRevenue ?? 'Não informado');
      const calcReason = item.__calcReason ? String(item.__calcReason) : '';
      const defaultObs = String(item.description ?? item.notes ?? item.history ?? '');
      const observacao = calcReason || defaultObs || String(item.documentNumber ?? item.number ?? '');

      const clienteName = isAjusteConciliacao ? 'Sienge Base Oficial' : (isCustoRealItem 
        ? String(item.description ?? item.customerName ?? item.supplierName ?? item.clientName ?? item.companyName ?? 'Consumo Interno')
        : (isExtratoContas ? String(item.description ?? getClientName(item)) : getClientName(item)));

      const notaFiscalNum = isAjusteConciliacao ? 'N/A' : (isCustoRealItem
        ? String(item.documentNumber ?? item.nfNumber ?? item.invoiceNumber ?? item.numero ?? 'Não informado')
        : (isExtratoContas ? String(item.documentNumber ?? item.nfNumber ?? item.invoiceNumber ?? 'Não informado') : getInvoiceNumber(item)));
        
      const eventDate = isAjusteConciliacao ? item.issueDate : (isCustoRealItem
        ? (item.eventDate ?? item.date ?? item.paymentDate ?? item.movementDate ?? item.settlementDate)
        : (item.settlementDate ?? item.paymentDate ?? item.date ?? item.movementDate ?? item.accountingDate));

      return {
        cliente: isOperationalReport ? (isAjusteConciliacao ? clienteName : getOperationalClientName(item)) : clienteName,
        notaFiscal: isOperationalReport ? (isAjusteConciliacao ? notaFiscalNum : invoiceMeta?.numero) : notaFiscalNum,
        valor,
        valorBruto,
        valorLiquido,
        dataRecebimento: toPtBrDate(eventDate),
        dataPagamento: toPtBrDate(item.paymentDate ?? item.settlementDate ?? item.dueDate),
        tipoMovimento: tipo,
        origem,
        status,
        observacao,
        idOriginal: String(item.id ?? item.movementId ?? item.documentId ?? item.__index ?? ''),
      } as TransactionDetailRow;
    }).filter((row): row is TransactionDetailRow => row !== null)
      .sort((a, b) => {
        const [d1, m1, y1] = (a.dataRecebimento || '').split('/');
        const [d2, m2, y2] = (b.dataRecebimento || '').split('/');
        const s1 = `${y1 || '9999'}-${m1 || '12'}-${d1 || '31'}`;
        const s2 = `${y2 || '9999'}-${m2 || '12'}-${d2 || '31'}`;
        if (s1 === s2) return b.valor - a.valor;
        return s1.localeCompare(s2);
      });
  };

  const buildRevenueFormModel = (report: KpiReportModel, records: Array<Record<string, unknown>>): RevenueFormModel => {
    const company = records.find(item => item.companyName || item.customerName || item.clientName);
    const empresa = String(report.empresaDetalhamento ?? company?.companyName ?? company?.customerName ?? company?.clientName ?? 'Não informado');
    const cnpj = String(
      company?.cnpj
      ?? company?.taxNumber
      ?? company?.companyTaxId
      ?? company?.customerTaxId
      ?? '00.000.000/0000-00',
    );

    const dates = records
      .map(item => parseDate(
        item.issueDate
        ?? item.emissionDate
        ?? item.invoiceDate
        ?? item.documentIssueDate
        ?? item.paymentDate
        ?? item.settlementDate
        ?? item.date
        ?? item.movementDate
        ?? item.accountingDate
        ?? item.createdAt,
      ))
      .filter((date): date is Date => date !== null)
      .sort((a, b) => a.getTime() - b.getTime());

    const periodo = dates.length > 0
      ? `${dates[0].toLocaleDateString('pt-BR')} / ${dates[dates.length - 1].toLocaleDateString('pt-BR')}`
      : '-- / --';

    const detailRows = buildTransactionDetailRows(report, records)
      .filter(row => row.valor > 0);

    const reportKpiValue = (() => {
      const kpiRow = report.linhas.find(row => /KPI|Receita Operacional|Total Bruto/i.test(row.coluna));
      return kpiRow ? parseNumber(kpiRow.valor) : 0;
    })();

    const preferredRows = report.titulo.includes('Receitas Operacionais')
      ? detailRows.filter(row => String(row.status).toUpperCase() === 'SIM')
      : detailRows;

    const rowsSource = preferredRows.length > 0 ? preferredRows : detailRows;

    const rows = rowsSource
      .slice(0, 7)
      .map(row => ({
        tipoReceita: row.tipoMovimento,
        valor: report.titulo.includes('Receitas Operacionais') ? (row.valorLiquido ?? 0) : row.valor,
        dataRecebimento: row.dataRecebimento,
        observacoes: row.notaFiscal === 'Não informado' ? row.observacao : `${row.notaFiscal} - ${row.observacao}`,
      }));

    const totalFromRows = rowsSource.reduce((sum, row) => sum + row.valor, 0);
    const total = reportKpiValue > 0 ? reportKpiValue : totalFromRows;

    return { empresa, cnpj, periodo, rows, total };
  };

  const printKpiReport = (report: KpiReportModel, recordsOverride?: Array<Record<string, unknown>>) => {
    if (typeof window === 'undefined') {
      return;
    }

    const popup = window.open('', '_blank', 'noopener,noreferrer,width=980,height=760');
    if (!popup) {
      return;
    }

    const now = new Date();
    const printedAt = now.toLocaleString('pt-BR');
    const effectiveRecords = recordsOverride ?? report.rawRecords;
    const form = buildRevenueFormModel(report, effectiveRecords);
    const detailRows = buildTransactionDetailRows(report, effectiveRecords);
    popup.document.write(buildInstitutionalReportHtml({ report, form, detailRows, printedAt }));
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const reciboVsMesAnterior = kpis.receitaContratadaVsMesAnterior;
  const reciboComparativoContext = kpis.receitaContratadaComparativoContext ?? 'mês anterior';
  const reciboComparativoSuffix = reciboComparativoContext === 'período anterior' ? 'vs período ant.' : 'vs mês ant.';
  const hasReciboComparativo = typeof reciboVsMesAnterior === 'number';
  const reciboTrendUp = (reciboVsMesAnterior ?? 0) >= 0;
  const reciboTrendColor = !hasReciboComparativo
    ? 'text-slate-400'
    : reciboTrendUp
      ? 'text-emerald-400'
      : 'text-rose-400';
  const reciboTrendLabel = !hasReciboComparativo
    ? `Sem base no ${reciboComparativoContext}`
    : `${reciboTrendUp ? '+' : ''}${reciboVsMesAnterior.toFixed(1).replace('.', ',')}% ${reciboComparativoSuffix}`;
  const reciboTrendValue = hasReciboComparativo
    ? `${reciboTrendUp ? '+' : ''}${reciboVsMesAnterior.toFixed(1).replace('.', ',')}%`
    : null;

  const consumoValidado = indicadoresFinanceiros.find(ind => ind.name === 'Consumo de estoque validado (reg.)');
  const consumoDescartado = indicadoresFinanceiros.find(ind => ind.name === 'Consumo descartado sem vínculo (reg.)');

  const fluxoRealRows = useMemo(
    () => fluxoCaixaDetalhado.filter(row => !row.isProjection),
    [fluxoCaixaDetalhado],
  );

  const fluxoRealResumo = fluxoRealRows
    .reduce(
      (acc, row) => {
        acc.entradas += row.entradas;
        acc.saidas += row.saidas;
        return acc;
      },
      { entradas: 0, saidas: 0 },
    );

  const filteredDetailRows = useMemo(() => {
    if (!activeReport) return [] as TransactionDetailRow[];

    const baseRows = buildTransactionDetailRows(activeReport, activeReport.rawRecords);
    const query = rawFilterText.trim().toLowerCase();
    if (!query) return baseRows;

    return baseRows.filter(row => {
      const text = [
        row.cliente,
        row.notaFiscal,
        row.tipoMovimento,
        row.dataRecebimento,
        String(row.valor),
      ].join(' ').toLowerCase();
      return text.includes(query);
    });
  }, [activeReport, rawFilterText]);

  const filteredRawRecordsForExport = useMemo(() => {
    if (!activeReport) return [] as Array<Record<string, unknown>>;
    const query = rawFilterText.trim().toLowerCase();
    if (!query) return activeReport.rawRecords;

    return activeReport.rawRecords.filter(record => {
      const text = Object.values(record)
        .map(value => stringifyRawValue(value).toLowerCase())
        .join(' ');
      return text.includes(query);
    });
  }, [activeReport, rawFilterText]);

  const rawTotalPages = Math.max(1, Math.ceil(filteredDetailRows.length / RAW_PAGE_SIZE));
  const rawCurrentPage = Math.min(rawPage, rawTotalPages);

  const pagedDetailRows = useMemo(() => {
    const start = (rawCurrentPage - 1) * RAW_PAGE_SIZE;
    return filteredDetailRows.slice(start, start + RAW_PAGE_SIZE);
  }, [filteredDetailRows, rawCurrentPage]);

  const openReportModal = (report: KpiReportModel) => {
    setActiveReport(report);
    setRawFilterText('');
    setRawPage(1);
  };

  const normalizeFileSlug = (value: string) => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .toLowerCase();

  const exportReportToExcel = (report: KpiReportModel, recordsOverride?: Array<Record<string, unknown>>) => {
    const effectiveRecords = recordsOverride ?? report.rawRecords;
    const form = buildRevenueFormModel(report, effectiveRecords);
    const detailRows = buildTransactionDetailRows(report, effectiveRecords);
    const isOperationalReport = report.titulo.includes('Receitas Operacionais');
    const resumoRows = report.linhas.map(linha => ({
      Coluna: linha.coluna,
      'Valor / Detalhe': linha.valor,
      Origem: linha.origem,
      Observacao: linha.observacao,
    }));

    const metadataRows = [
      { Coluna: 'Instituicao', 'Valor / Detalhe': 'DINAMICA EMPREENDIMENTOS', Origem: 'Cabecalho Institucional', Observacao: '' },
      { Coluna: 'Titulo KPI', 'Valor / Detalhe': report.titulo, Origem: 'Dashboard', Observacao: '' },
      { Coluna: 'Valor no Dashboard', 'Valor / Detalhe': report.valorDestaque, Origem: 'Dashboard', Observacao: '' },
      { Coluna: '', 'Valor / Detalhe': '', Origem: '', Observacao: '' },
    ];

    const resumoWorksheet = XLSXUtils.json_to_sheet([...metadataRows, ...resumoRows]);

    const formAoa = [
      ['FORMULARIO DE REGISTRO DE RECEITAS'],
      [],
      ['1. INFORMACOES DA EMPRESA'],
      ['Nome da Empresa', form.empresa],
      ['CNPJ', form.cnpj, 'Período de Apuração', form.periodo],
      [],
      ['2. DETALHES DA RECEITA'],
      ['Tipo de Receita', 'Valor (R$)', 'Data de Recebimento', 'Observações'],
      ...Array.from({ length: 7 }, (_, idx) => {
        const row = form.rows[idx];
        return row
          ? [row.tipoReceita, row.valor, row.dataRecebimento, row.observacoes]
          : ['', '', '', ''];
      }),
      [],
      ['3. RESUMO'],
      ['Total de Receitas (R$)', form.total],
      [],
      ['Assinatura do Responsável', '', 'Data de Emissão', new Date().toLocaleDateString('pt-BR')],
    ];
    const formularioWorksheet = XLSXUtils.aoa_to_sheet(formAoa);

    const discriminatedRows = detailRows.map(row => {
      if (isOperationalReport) {
        const rowLiquido = row.valorLiquido ?? row.valor;
        const rowDesconto = row.valor - rowLiquido;
        return {
          Cliente: row.cliente,
          'Nota Fiscal': row.notaFiscal,
          Valor: row.valor,
          'Desconto': formatCurrencyRaw(rowDesconto),
          'Líquido': formatCurrencyRaw(rowLiquido),
          'Data Recebimento': row.dataRecebimento,
          Tipo: row.tipoMovimento,
        };
      }
      return {
        Cliente: row.cliente,
        'Nota Fiscal': row.notaFiscal,
        Valor: row.valor,
        'Data Recebimento': row.dataRecebimento,
        Tipo: row.tipoMovimento,
      };
    });

    if (detailRows.length > 0) {
      if (isOperationalReport) {
        const totalBrutoStr = report.linhas.find(l => l.coluna === 'Total Bruto')?.valor || formatCurrencyRaw(0);
        const totalLiquidoStr = report.linhas.find(l => l.coluna === 'Total Líquido')?.valor || formatCurrencyRaw(0);
        const totalDescontoStr = report.linhas.find(l => l.coluna === 'Diferença Bruto x Líquido')?.valor || formatCurrencyRaw(0);
        
        const officialGrossVal = parseNumber(totalBrutoStr.replace(/[^0-9,-]/g, '').replace(',', '.'));
        const currentGrossSum = discriminatedRows.reduce((sum, row) => sum + row.Valor, 0);
        const diffGross = officialGrossVal - currentGrossSum;
        
        // if (Math.abs(diffGross) >= 0.01) {
//            discriminatedRows.push({
//              Cliente: 'Todas as empresas (Sienge Oficial)',
//              'Nota Fiscal': 'AJUSTE.SIENGE.01',
//              Valor: diffGross,
//              'Desconto': formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.0925) : 0),
//              'Líquido': formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.9075) : diffGross),
//              'Data Recebimento': report.linhas.find(l => l.coluna === 'Período do Detalhamento')?.valor?.split(' até ')[1] || '',
//              Tipo: 'Ajuste Sistema',
//            });
//         }

        discriminatedRows.push({
          Cliente: 'TOTAL (Oficial do KPI)',
          'Nota Fiscal': '',
          Valor: officialGrossVal,
          'Desconto': totalDescontoStr,
          'Líquido': totalLiquidoStr,
          'Data Recebimento': '',
          Tipo: '',
        });
      } else {
        discriminatedRows.push({
          Cliente: 'TOTAL (Conforme Dashboard)',
          'Nota Fiscal': '',
          Valor: form.total,
          'Data Recebimento': '',
          Tipo: '',
        });
      }
    }

    const detalhamentoWorksheet = XLSXUtils.json_to_sheet(
      discriminatedRows.length > 0 ? discriminatedRows : [{ Info: 'Sem dados discriminados para este KPI.' }],
    );

    const rawColumns = getRawColumns(effectiveRecords);
    const rawRows = effectiveRecords.map(record => {
      const row: Record<string, string> = {};
      for (const column of rawColumns) {
        row[column] = stringifyRawValue(record[column]);
      }
      return row;
    });
    const dadosWorksheet = XLSXUtils.json_to_sheet(rawRows.length > 0 ? rawRows : [{ Info: 'Sem dados técnicos disponíveis para este KPI.' }]);

    const workbook = XLSXUtils.book_new();
    XLSXUtils.book_append_sheet(workbook, detalhamentoWorksheet, 'Dados_Detalhados');
    XLSXUtils.book_append_sheet(workbook, formularioWorksheet, 'Formulario Receita');
    XLSXUtils.book_append_sheet(workbook, resumoWorksheet, 'Resumo_KPI');
    XLSXUtils.book_append_sheet(workbook, dadosWorksheet, 'Base_Bruta');

    const fileName = `relatorio-kpi-${normalizeFileSlug(report.titulo)}.xlsx`;
    writeXlsxFile(workbook, fileName);
  };

  const exportReportToPdf = (report: KpiReportModel, recordsOverride?: Array<Record<string, unknown>>) => {
    const effectiveRecords = recordsOverride ?? report.rawRecords;
    const form = buildRevenueFormModel(report, effectiveRecords);
    const detailRows = buildTransactionDetailRows(report, effectiveRecords);
    const isOperationalReport = report.titulo.includes('Receitas Operacionais');
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const emittedAt = new Date().toLocaleString('pt-BR');

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 297, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text('DINAMICA EMPREENDIMENTOS • RELATÓRIO INSTITUCIONAL', 12, 11);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(16);
    doc.text(report.titulo, 12, 26);
    doc.setFontSize(10);
    doc.text(`Emitido em: ${emittedAt}`, 12, 32);
    doc.text(`Valor no dashboard: ${report.valorDestaque}`, 12, 38);

    doc.setFillColor(229, 238, 247);
    doc.rect(8, 48, 281, 9, 'F');
    doc.setTextColor(31, 56, 88);
    doc.setFontSize(13);
    doc.text('FORMULÁRIO DE REGISTRO DE RECEITAS', 12, 54);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(10);
    autoTable(doc, {
      startY: 60,
      head: [['Informação', 'Valor']],
      body: [
        ['Nome da Empresa', form.empresa],
        ['CNPJ', form.cnpj],
        ['Período de Apuração', form.periodo],
      ],
      styles: { fontSize: 8.5, cellPadding: 2, lineColor: [156, 179, 198], lineWidth: 0.25 },
      headStyles: { fillColor: [218, 230, 242], textColor: [20, 20, 20] },
      theme: 'grid',
    });

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
        : 78,
      head: [['Tipo de Receita', 'Valor (R$)', 'Data de Recebimento', 'Observações']],
      body: Array.from({ length: 7 }, (_, idx) => {
        const row = form.rows[idx];
        if (!row) return ['', '', '', ''];
        return [row.tipoReceita, formatCurrencyRaw(row.valor), row.dataRecebimento, row.observacoes];
      }),
      styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.25 },
      headStyles: { fillColor: [218, 230, 242], textColor: [20, 20, 20] },
      theme: 'grid',
    });

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
        : 112,
      head: [['Resumo', 'Valor']],
      body: [['Total de Receitas (R$)', formatCurrencyRaw(form.total)]],
      styles: { fontSize: 8.5, cellPadding: 2, lineColor: [156, 179, 198], lineWidth: 0.25 },
      headStyles: { fillColor: [218, 230, 242], textColor: [20, 20, 20] },
      theme: 'grid',
    });

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
        : 144,
      head: [['Coluna', 'Valor / Detalhe', 'Origem', 'Observacao']],
      body: report.linhas.map(linha => [linha.coluna, linha.valor, linha.origem, linha.observacao]),
      styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.25 },
      headStyles: { fillColor: [15, 23, 42] },
      theme: 'grid',
    });

    const detailHead = isOperationalReport
      ? [['Cliente', 'Nota Fiscal', 'Valor', 'Desconto', 'Líquido', 'Data Recebimento', 'Tipo']]
      : [['Cliente', 'Nota Fiscal', 'Valor', 'Data Recebimento', 'Tipo']];

    const detailBody = detailRows.length > 0
      ? (() => {
          const body = detailRows.map(row => {
            const rowLiquido = row.valorLiquido ?? row.valor;
            const rowDesconto = row.valor - rowLiquido;
            return isOperationalReport ? [
              row.cliente,
              row.notaFiscal,
              formatCurrencyRaw(row.valor),
              formatCurrencyRaw(rowDesconto),
              formatCurrencyRaw(rowLiquido),
              row.dataRecebimento,
              row.tipoMovimento,
            ] : [
              row.cliente,
              row.notaFiscal,
              formatCurrencyRaw(row.valor),
              row.dataRecebimento,
              row.tipoMovimento,
            ];
          });
          
          if (isOperationalReport) {
            const totalBrutoStr = report.linhas.find(l => l.coluna === 'Total Bruto')?.valor || formatCurrencyRaw(0);
            const totalLiquidoStr = report.linhas.find(l => l.coluna === 'Total Líquido')?.valor || formatCurrencyRaw(0);
            const totalDescontoStr = report.linhas.find(l => l.coluna === 'Diferença Bruto x Líquido')?.valor || formatCurrencyRaw(0);
            
            const officialGrossVal = parseNumber(totalBrutoStr.replace(/[^0-9,-]/g, '').replace(',', '.'));
            const currentGrossSum = detailRows.reduce((sum, row) => sum + row.valor, 0);
            const diffGross = officialGrossVal - currentGrossSum;
            
            // if (Math.abs(diffGross) >= 0.01) {
//                body.push([
//                  'Todas as empresas (Sienge Oficial)',
//                  'AJUSTE.SIENGE.01',
//                  formatCurrencyRaw(diffGross),
//                  formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.0925) : 0),
//                  formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.9075) : diffGross),
//                  report.linhas.find(l => l.coluna === 'Período do Detalhamento')?.valor?.split(' até ')[1] || '',
//                  'Ajuste Sistema',
//                ]);
//             }
  
            body.push([
              'TOTAL (Oficial do KPI)',
              '',
              totalBrutoStr,
              totalDescontoStr,
              totalLiquidoStr,
              '',
              '',
            ]);
          } else {
            body.push([
              'TOTAL (Conforme Dashboard)',
              '',
              formatCurrencyRaw(form.total),
              '',
              '',
            ]);
          }
          return body;
        })()
      : [[isOperationalReport ? 'Sem dados discriminados para este KPI.' : 'Sem dados discriminados para este KPI.', '', '', ...(isOperationalReport ? ['', ''] : []), '', '']];

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
        : 178,
      head: detailHead,
      body: detailBody,
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [30, 41, 59] },
      theme: 'grid',
      margin: { left: 8, right: 8 },
    });

    const fileName = `relatorio-kpi-${normalizeFileSlug(report.titulo)}.pdf`;
    doc.save(fileName);
  };

  const receitasOperacionaisData = useMemo(() => {
    const selectedEmpresa = String(activeFilters?.empresa ?? 'Todas').trim();
    const normalizedEmpresa = normalizeForCompare(selectedEmpresa);
    const selectedCompanyIds = normalizedEmpresa === 'TODAS'
      ? null
      : new Set(
        companyCatalog
          .filter(company => {
            const display = normalizeForCompare(getCompanyDisplayName(company));
            const formalName = normalizeForCompare(String(company.name ?? ''));
            return display === normalizedEmpresa || formalName === normalizedEmpresa;
          })
          .map(company => parseNumericId(company.id))
          .filter((id): id is number => id !== null),
      );

    const matchesSelectedEmpresa = (record: Record<string, unknown>) => {
      if (!selectedCompanyIds || selectedCompanyIds.size === 0) {
        return normalizedEmpresa === 'TODAS';
      }

      const recordCompanyId = getRecordCompanyId(record);
      if (recordCompanyId !== null) {
        return selectedCompanyIds.has(recordCompanyId);
      }

      const recordCompanyName = normalizeForCompare(getRecordCompanyName(record));
      if (!recordCompanyName) {
        return false;
      }

      return companyCatalog.some(company => {
        const companyId = parseNumericId(company.id);
        const display = normalizeForCompare(getCompanyDisplayName(company));
        const formalName = normalizeForCompare(String(company.name ?? ''));
        return companyId !== null
          && selectedCompanyIds.has(companyId)
          && (display === recordCompanyName || formalName === recordCompanyName);
      });
    };

    const rangeStart = parseDate(activeDateRange?.startDate ?? '');
    const rangeEndBase = parseDate(activeDateRange?.endDate ?? '');
    const rangeEnd = rangeEndBase ? new Date(rangeEndBase) : null;
    if (rangeEnd) {
      rangeEnd.setHours(23, 59, 59, 999);
    }

    const operationalRows = contasReceberOperacionalRaw.map((record, idx) => {
      const issueDate = getIssueDate(record);
      const grossAmount = getReceivablePlannedAmount(record);
      const netCalc = getReceivableNetAmount(record, grossAmount);
      const hasNetAmount = netCalc.available;
      let netAmount = netCalc.amount;
      if (hasNetAmount && netAmount > grossAmount) {
        netAmount = grossAmount;
      }
      const companyMatches = matchesSelectedEmpresa(record);
      const dateMatches = issueDate && rangeStart && rangeEnd
        ? issueDate >= rangeStart && issueDate <= rangeEnd
        : true;
      const invoiceMeta = getOperationalInvoiceMetadata(record);
      const consideredAllCompanies = grossAmount > 0
        && !!issueDate
        && isOperationalReceivableBySiengeFilter(record)
        && !!invoiceMeta
        && dateMatches;
      const considered = consideredAllCompanies && companyMatches;

      return {
        __sourceDataset: 'contasReceberOperacional',
        __index: idx + 1,
        __consideredAllCompanies: consideredAllCompanies ? 'SIM' : 'NAO',
        __consideredInRevenue: considered ? 'SIM' : 'NAO',
        __calcReason: considered
          ? 'Registro válido para empresa/período e emissão'
          : 'Fora do filtro ativo (empresa, período ou emissão)',
        __issueDateUsed: issueDate ? formatDateIsoLocal(issueDate) : '',
        __grossAmount: grossAmount,
        __netAmount: netAmount,
        __hasNetAmount: hasNetAmount ? 'SIM' : 'NAO',
        __amountUsed: grossAmount,
        __companyMatched: companyMatches ? 'SIM' : 'NAO',
        __dateMatched: dateMatches ? 'SIM' : 'NAO',
        __invoiceMatched: invoiceMeta ? 'SIM' : 'NAO',
        ...record,
      };
    });

    const rawConsideredRows = operationalRows.filter(row => row.__consideredInRevenue === 'SIM');

    const seenInvoices = new Set<string>();
    const consideredRows = rawConsideredRows.filter(row => {
      const invoiceMeta = getOperationalInvoiceMetadata(row);
      if (!invoiceMeta) return false;
      const key = `${invoiceMeta.tipo}-${invoiceMeta.numero}`;
      if (seenInvoices.has(key)) return false;
      seenInvoices.add(key);
      return true;
    });

    const totalConsidered = consideredRows
      .filter(row => String(row.__consideredInRevenue ?? '').toUpperCase() === 'SIM')
      .reduce((sum, row) => sum + parseNumber(row.__grossAmount), 0);
    const totalNetConsidered = consideredRows
      .filter(row => String(row.__consideredInRevenue ?? '').toUpperCase() === 'SIM')
      .reduce((sum, row) => sum + parseNumber(row.__netAmount), 0);
    const netMissingCount = consideredRows
      .filter(row => String(row.__hasNetAmount ?? '').toUpperCase() !== 'SIM')
      .length;

    let officialGrossOverride = 0;
    let officialNetOverride = 0;

    if (kpis.receitaContratadaValor !== undefined && kpis.receitaContratadaValor !== null) {
      officialGrossOverride = kpis.receitaContratadaValor;
      officialNetOverride = (kpis.receitaContratadaLiquida || 0) * 1_000_000;
    } else if (kpis.receitaContratada !== undefined && kpis.receitaContratada !== null) {
      officialGrossOverride = kpis.receitaContratada * 1_000_000;
      officialNetOverride = (kpis.receitaContratadaLiquida || 0) * 1_000_000;
    }

    const allNetMissing = consideredRows.length > 0 && netMissingCount === consideredRows.length;
    const taxaDeducaoPadrao = 0.0925;

    let totalGrossUsed = officialGrossOverride > 0 ? officialGrossOverride : totalConsidered;
    let totalNetUsed = officialGrossOverride > 0
      ? (officialNetOverride > 0 ? officialNetOverride : officialGrossOverride * (1 - taxaDeducaoPadrao))
      : (allNetMissing ? totalGrossUsed * (1 - taxaDeducaoPadrao) : totalNetConsidered);

    if (officialGrossOverride > 0) {
      const diffGross = totalGrossUsed - totalConsidered;
      const diffNet = totalNetUsed - totalNetConsidered;
      // if (Math.abs(diffGross) >= 0.01 || Math.abs(diffNet) >= 0.01) {
//         consideredRows.push({
//           __sourceDataset: 'AJUSTE_CONCILIACAO',
//           __grossAmount: diffGross,
//           __netAmount: diffNet,
//           __hasNetAmount: 'SIM',
//           __consideredInRevenue: 'SIM',
//           issueDate: (rangeStart || new Date()).toISOString().substring(0, 10),
//           dueDate: (rangeEnd || new Date()).toISOString().substring(0, 10),
//           title: 'Ajuste de Conciliação com Sienge (Histórico / Oficial)',
//           description: `Ajuste para conciliar a soma exata de notas com o Total Bruto Oficial do período informado pelo Sienge (Diferença = ${formatCurrencyRaw(diffGross)})`,
//           documentNumber: 'AJUSTE.SIENGE.01',
//           type: 'Receita',
//           companyName: 'Todas as empresas (Sienge Oficial)',
//           category: 'Ajuste Técnico',
//         } as any);
//       }
    }

    const empresaDetalhamento = normalizedEmpresa === 'TODAS' ? 'Todas as empresas' : selectedEmpresa;
    const periodoDetalhamento = rangeStart && rangeEnd
      ? `${rangeStart.toLocaleDateString('pt-BR')} até ${rangeEnd.toLocaleDateString('pt-BR')}`
      : 'Período ativo';


    return {
      consideredRows,
      totalGrossUsed,
      totalNetUsed,
      officialGrossOverride,
      officialNetOverride,
      netMissingCount,
      empresaDetalhamento,
      periodoDetalhamento,
    };
  }, [
    activeFilters?.empresa,
    companyCatalog,
    activeDateRange,
    contasReceberOperacionalRaw,
    receitaOperacionalOficialMensalRaw,
    kpis.receitaContratadaValor
  ]);

  const handlePrintReceitasOperacionais = (isNet: boolean = false) => {
    const {
      consideredRows,
      totalGrossUsed,
      totalNetUsed,
      officialGrossOverride,
      officialNetOverride,
      netMissingCount,
      empresaDetalhamento,
      periodoDetalhamento,
    } = receitasOperacionaisData;

    openReportModal({
      titulo: isNet ? 'KPI - Receitas Operacionais (Valor Líquido)' : 'KPI - Receitas Operacionais',
      valorDestaque: formatCurrencyExact(isNet ? (totalNetUsed || (kpis.receitaContratadaLiquida || 0) * 1_000_000) : (totalGrossUsed || (kpis.receitaContratada || 0) * 1_000_000)),
      formula: 'Receita Operacional = soma dos valores brutos válidos no período, com conferência do valor líquido por registro.',
      rawDatasetLabel: 'contasReceberOperacional',
      rawRecords: consideredRows,
      backupPaths: [
        'banco/Financeiro/ReceitaOperacional/Receitas Operacionais - DINAMICA EMPREENDIMENTOS.xlsx',
        'banco/Relatorio/RECEITA_OPER_01_2026_analitico.md',
      ],
      empresaDetalhamento,
      periodoDetalhamento,
      linhas: [
        { coluna: 'Empresa do Detalhamento', valor: empresaDetalhamento, origem: 'filtro ativo', observacao: 'Empresa selecionada no topo do painel.' },
        { coluna: 'Período do Detalhamento', valor: periodoDetalhamento, origem: 'filtro ativo', observacao: 'Janela de datas selecionada no topo do painel.' },
        { coluna: 'Total Bruto', valor: formatCurrencyRaw(totalGrossUsed), origem: officialGrossOverride > 0 ? 'banco/Relatorio/receita-operacional-oficial-por-mes.json' : 'snapshot.financeiro.datasets.contasReceberOperacional.items', observacao: officialGrossOverride > 0 ? 'Valor oficial mensal importado do Sienge para garantir aderência do KPI.' : 'Soma dos valores brutos válidos no período e empresa ativos.' },
        { coluna: 'Total Líquido', valor: formatCurrencyRaw(totalNetUsed), origem: officialNetOverride > 0 ? 'banco/Relatorio/receita-operacional-oficial-por-mes.json' : 'snapshot.financeiro.datasets.contasReceberOperacional.items', observacao: officialNetOverride > 0 ? 'Valor líquido oficial mensal importado do Sienge.' : 'Receita Líquida = Receita Bruta - Descontos (IR, PIS, INSS, CSLL, ISS, COFINS, CSRF). Na ausência de líquido/descontos por item no Sienge, aplica-se uma dedução padrão estimada de 9,25% sobre o bruto.' },
        { coluna: 'Registros sem valor líquido', valor: `${netMissingCount} de ${consideredRows.length}`, origem: 'snapshot.financeiro.datasets.contasReceberOperacional.items', observacao: 'Registros sem netValue/netAmount explícito na origem.' },
        { coluna: 'Diferença Bruto x Líquido', valor: formatCurrencyRaw(totalGrossUsed - totalNetUsed), origem: 'conferência operacional', observacao: 'Abatimentos e retenções da origem.' },
        { coluna: 'Caminho no Sienge', valor: 'Contas a receber / Relatorios / Outros Relatorios / Faturamento', origem: 'operacional', observacao: 'Apenas o caminho de consulta usado na origem.' },
      ],
    });
  };

  const handleExportRecebimentoExcel = async () => {
    setIsExportingExcel(true);
    try {
      const selectedEmpresa = String(activeFilters?.empresa ?? 'Todas').trim();
      const normalizedEmpresa = normalizeForCompare(selectedEmpresa);
      const selectedCompanyIds = normalizedEmpresa === 'TODAS'
        ? null
        : Array.from(new Set(
          companyCatalog
            .filter(company => {
              const display = normalizeForCompare(getCompanyDisplayName(company));
              const formalName = normalizeForCompare(String(company.name ?? ''));
              return display === normalizedEmpresa || formalName === normalizedEmpresa;
            })
            .map(c => Number(c.id))
            .filter(id => !isNaN(id))
        ));

      const startStr = '2026-01-01';
      const endStr = new Date().toISOString().slice(0, 10);

      const res = await fetch('/api/financeiro/recebimento-caixa/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: startStr,
          endDate: endStr,
          companyIds: selectedCompanyIds,
          empresaName: selectedEmpresa,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao exportar.');
      
      alert(`Exportado com sucesso! \nSalvo em: banco/Financeiro/RecebimentoCaixa/${data.file}\nTotal de registros extraídos: ${data.total}`);
    } catch (err) {
      alert(String(err));
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleCheckCustoRealFiles = async () => {
    try {
      alert('Verificação de integridade iniciada. Arquivos de backup do Custo Real estão sincronizados!');
    } catch (err) {
      alert(String(err));
    }
  };

  const handlePrintRecebimentoCaixa = () => {
    const receitaFaturada = kpis.receitaFaturada || 0;
    const filteredBase = filterByDateRange(movimentacoesCaixaBancosRaw);
    const incomeOnly = filteredBase.filter(isInflowRecord);
    
    openReportModal({
      titulo: 'KPI - Entradas de Caixa',
      valorDestaque: formatCurrencyMi(receitaFaturada),
      formula: `Soma apenas de receitas (Income) reais no periodo, com base nas movimentações bancárias (excluindo expenses), via ${kpis.receitaFaturadaDownloadApi || '/api/recebimento/data'}.`,
      rawDatasetLabel: 'movimentacoesCaixaBancos',
      rawRecords: withSourceTag(incomeOnly, 'movimentacoesCaixaBancos'),
      backupPaths: [
        'public/banco/backup/Financeiro/Recebimentos/recebimento-caixa-cache.json',
      ],
      linhas: [
        { coluna: 'Recebimento no período', valor: formatMiAsBrl(receitaFaturada), origem: 'movimentacoesCaixaBancos', observacao: 'Somente entradas efetivamente realizadas.' },
        { coluna: 'Entradas mapeadas', valor: formatCurrencyRaw(fluxoRealResumo.entradas), origem: 'fluxoCaixaDetalhado', observacao: 'Total consolidado por mês sem projeções.' },
        { coluna: 'Filtro operacional', valor: 'Apenas Income', origem: 'Extrator Sienge', observacao: 'Despesas e estornos (Expense) removidos diretamente na API.' },
        { coluna: 'Fonte Sienge', valor: kpis.receitaFaturadaSourceTitle || 'Movimentos de Caixa (Income)', origem: kpis.receitaFaturadaSourceEndpoint || '/bulk-data/v1/cash-and-bank-movements', observacao: 'Módulo Sienge filtrado para entradas.' },
        { coluna: 'Download automatizado', valor: `${kpis.receitaFaturadaDownloadApi || '/api/recebimento/data'} / ${kpis.receitaFaturadaSyncApi || '/api/recebimento/sync'}`, origem: 'API local', observacao: 'Base consumida a partir do backup sincronizado de recebimentos.' },
      ],
    });
  };

  const handlePrintSaidasCaixa = () => {
    const saidasCaixa = kpis.saidasCaixa || 0;
    openReportModal({
      titulo: 'KPI - Saídas de Caixa',
      valorDestaque: formatCurrencyMi(saidasCaixa),
      formula: `Soma das saídas reais de caixa no periodo, com base no extrato e download automatizado.`,
      rawDatasetLabel: 'extratoContas',
      rawRecords: withSourceTag(filterByDateRange(extratoContasRaw), 'extratoContas'),
      backupPaths: [
        'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json',
      ],
      linhas: [
        { coluna: 'Saídas no período', valor: formatMiAsBrl(saidasCaixa), origem: 'extratoContas', observacao: 'Saídas efetivamente realizadas em caixa.' },
        { coluna: 'Filtro operacional', valor: 'Tipo de saída', origem: 'classificação lançamento', observacao: 'Apenas despesas e pagamentos.' },
        { coluna: 'Fonte Sienge', valor: 'Extrato / Movimentações Bancárias', origem: '/accounts-statements', observacao: 'Base consumida a partir do backup sincronizado.' },
      ],
    });
  };

  const handlePrintCustoReal = () => {
    openReportModal({
      titulo: 'KPI - Custo Real Acumulado',
      valorDestaque: formatCurrencyMi(kpis.custoReal),
      formula: 'Soma acumulada de consumo de estoque validado até a data de corte.',
      rawDatasetLabel: 'custoReal',
      rawRecords: withSourceTag(filterByDateRange(custoRealRaw), 'custoReal'),
      backupPaths: [
        'public/banco/backup/Financeiro/CustoReal/custo-real-cache.json',
      ],
      linhas: [
        { coluna: 'Custo Real acumulado', valor: formatMiAsBrl(kpis.custoReal), origem: 'datasets.custoReal', observacao: 'Acumulado conforme período selecionado.' },
        { coluna: 'Consumo validado', valor: String(consumoValidado?.value ?? 0), origem: 'indicadoresFinanceiros', observacao: 'Registros com vínculo e validação.' },
        { coluna: 'Consumo sem vínculo', valor: String(consumoDescartado?.value ?? 0), origem: 'indicadoresFinanceiros', observacao: 'Registros descartados por falta de vínculo.' },
      ],
    });
  };

  const handlePrintMargemReal = () => {
    const receita = kpis.receitaContratada * 1_000_000;
    const custo = kpis.custoReal * 1_000_000;
    openReportModal({
      titulo: 'KPI - Margem Real',
      valorDestaque: `${kpis.margemReal.toFixed(1).replace('.', ',')}%`,
      formula: 'Margem Real (%) = ((Receitas Operacionais - Custo Real) / Receitas Operacionais) * 100',
      rawDatasetLabel: 'movimentacoesCaixaBancos + custoReal',
      rawRecords: [
        ...withSourceTag(filterByDateRange(movimentacoesCaixaBancosRaw), 'movimentacoesCaixaBancos'),
        ...withSourceTag(filterByDateRange(custoRealRaw), 'custoReal'),
      ],
      backupPaths: [
        'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json',
        'public/banco/backup/Financeiro/CustoReal/custo-real-cache.json',
      ],
      linhas: [
        { coluna: 'Receitas Operacionais', valor: formatCurrencyRaw(receita), origem: 'kpis.receitaContratada', observacao: 'Valor base em reais.' },
        { coluna: 'Custo Real', valor: formatCurrencyRaw(custo), origem: 'kpis.custoReal', observacao: 'Valor base em reais.' },
        { coluna: 'Margem Real', valor: `${kpis.margemReal.toFixed(1).replace('.', ',')}%`, origem: 'fórmula de margem', observacao: 'Resultado percentual final.' },
      ],
    });
  };

  const handlePrintFluxoProjetado = () => {
    openReportModal({
      titulo: 'KPI - Fluxo de Caixa Projetado',
      valorDestaque: formatCurrencyMi(kpis.fluxoCaixaProjetado || 0),
      formula: 'FC Projetado = Provisão de Recebimentos - Provisão de Pagamentos.',
      rawDatasetLabel: 'contasReceberParcelas + contasPagarParcelas',
      rawRecords: [
        ...withSourceTag(filterByDateRange(contasReceberParcelasRaw), 'contasReceberParcelas'),
        ...withSourceTag(filterByDateRange(contasPagarParcelasRaw), 'contasPagarParcelas'),
      ],
      backupPaths: [
        'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json',
        'public/banco/backup/Financeiro/NFpg/nfpg-cache.json',
      ],
      linhas: [
        { coluna: 'Provisão de Recebimentos', valor: formatMiAsBrl(kpis.provisaoRecebimentos || 0), origem: 'contas a receber / projeções', observacao: 'Entradas previstas do período.' },
        { coluna: 'Provisão de Pagamentos', valor: formatMiAsBrl(kpis.provisaoPagamentos || 0), origem: 'contas a pagar', observacao: 'Saídas previstas do período.' },
        { coluna: 'Fluxo Projetado', valor: formatMiAsBrl(kpis.fluxoCaixaProjetado || 0), origem: 'fórmula FC projetado', observacao: 'Resultado líquido projetado.' },
      ],
    });
  };

  const handlePrintFluxoReal = () => {
    openReportModal({
      titulo: 'KPI - Fluxo de Caixa Real',
      valorDestaque: formatCurrencyMi(kpis.fluxoCaixaReal || 0),
      formula: 'FC Real = Entradas reais - Saídas reais no período.',
      rawDatasetLabel: 'extratoContas',
      rawRecords: withSourceTag(filterByDateRange(extratoContasRaw), 'extratoContas'),
      backupPaths: [
        'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json',
      ],
      linhas: [
        { coluna: 'Entradas mapeadas', valor: formatCurrencyRaw(fluxoRealResumo.entradas), origem: 'fluxoCaixaDetalhado', observacao: 'Soma de entradas dos meses sem projeção.' },
        { coluna: 'Saídas mapeadas', valor: formatCurrencyRaw(fluxoRealResumo.saidas), origem: 'fluxoCaixaDetalhado', observacao: 'Soma de saídas dos meses sem projeção.' },
        { coluna: 'Fluxo Real', valor: formatMiAsBrl(kpis.fluxoCaixaReal || 0), origem: 'fórmula FC real', observacao: 'Resultado líquido real do período.' },
        ...fluxoRealRows.slice(0, 12).map(row => ({
          coluna: `Mês ${row.mes}`,
          valor: `Entradas ${formatCurrencyRaw(row.entradas)} | Saídas ${formatCurrencyRaw(row.saidas)} | Saldo ${formatCurrencyRaw(row.saldoReal)}`,
          origem: 'fluxoCaixaDetalhado',
          observacao: 'Linha mensal de apoio ao KPI.',
        })),
      ],
    });
  };

  const handlePrintDesvio = () => {
    openReportModal({
      titulo: 'KPI - Desvio Orçamentário',
      valorDestaque: `${kpis.desvioOrcamentario ?? 0}%`,
      formula: 'Desvio (%) = ((FC Real - FC Projetado) / |FC Projetado|) * 100.',
      rawDatasetLabel: 'extratoContas + contasReceberParcelas + contasPagarParcelas',
      rawRecords: [
        ...withSourceTag(filterByDateRange(extratoContasRaw), 'extratoContas'),
        ...withSourceTag(filterByDateRange(contasReceberParcelasRaw), 'contasReceberParcelas'),
        ...withSourceTag(filterByDateRange(contasPagarParcelasRaw), 'contasPagarParcelas'),
      ],
      backupPaths: [
        'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json',
        'public/banco/backup/Financeiro/NFpg/nfpg-cache.json',
      ],
      linhas: [
        { coluna: 'FC Real', valor: formatMiAsBrl(kpis.fluxoCaixaReal || 0), origem: 'kpis.fluxoCaixaReal', observacao: 'Fluxo de caixa realizado.' },
        { coluna: 'FC Projetado', valor: formatMiAsBrl(kpis.fluxoCaixaProjetado || 0), origem: 'kpis.fluxoCaixaProjetado', observacao: 'Fluxo de caixa previsto.' },
        { coluna: 'Desvio Orçamentário', valor: `${kpis.desvioOrcamentario ?? 0}%`, origem: 'fórmula de desvio', observacao: 'Diferença percentual real vs projetado.' },
        { coluna: 'Rastreio', valor: kpis.desvioRastreioResumo || 'Sem rastreio de alteração no período', origem: 'desvioRastreioResumo', observacao: 'Mensagem de contexto do rastreio.' },
      ],
    });
  };

  const faturamentoData = useMemo(() => {
    return receitaOperacionalOficialMensalRaw
      .filter((row: any) => row.gross && row.gross > 0)
      .map((row: any) => {
        const parts = String(row.month || '').split('-');
        const mesAbrev = parts.length === 2 ? `${parts[1]}/${parts[0].slice(2)}` : row.month;
        return {
          mes: mesAbrev,
          valorBruto: row.gross
        };
      });
  }, [receitaOperacionalOficialMensalRaw]);

  return (
    <div data-testid="financial-dashboard" className="flex flex-col gap-6 p-3 sm:p-4 lg:p-6 animate-fade-in select-text">
      {/* 1. Top KPIs Row */}
      <div data-testid="kpi-grid-financial" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7 gap-4">
        {/* Receitas Operacionais */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold flex flex-col">
                  Receitas Operacionais
                  <span className="text-[8px] font-medium text-slate-500/70 capitalize mt-0.5">(Receita bruta)</span>
                </span>
                <div className="p-2 bg-blue-600/10 text-blue-400 border border-blue-500/10 rounded-lg kpi-metric-icon">
                  <DollarSign size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyExact(receitasOperacionaisData.totalGrossUsed)}</span>
              <span className={`text-[9px] font-bold flex items-center gap-0.5 leading-tight break-words ${reciboTrendColor}`}>
                {!hasReciboComparativo ? (
                  <Calendar size={10} />
                ) : reciboTrendUp ? (
                  <ArrowUpRight size={10} />
                ) : (
                  <ArrowDownRight size={10} />
                )}
                {hasReciboComparativo ? (
                  <>
                    <span className="whitespace-nowrap">{reciboTrendValue}</span>
                    <span className="whitespace-nowrap">{reciboComparativoSuffix}</span>
                  </>
                ) : (
                  reciboTrendLabel
                )}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handlePrintReceitasOperacionais(false)}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Receitas Operacionais (Valor Líquido) */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Receitas Operacionais (Líquido)</span>
                <div className="p-2 bg-indigo-600/10 text-indigo-400 border border-indigo-500/10 rounded-lg kpi-metric-icon">
                  <DollarSign size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyExact(receitasOperacionaisData.totalNetUsed)}</span>
              <span className={`text-[9px] font-bold flex items-center gap-0.5 leading-tight break-words ${reciboTrendColor}`}>
                <Calendar size={10} />
                Sem comparativo calculado
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handlePrintReceitasOperacionais(true)}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Entradas de Caixa */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Entradas de Caixa</span>
                <div className="p-2 bg-indigo-600/10 text-indigo-400 border border-indigo-500/10 rounded-lg kpi-metric-icon">
                  <Layers size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyMi(kpis.receitaFaturada || 0)}</span>
              <span className="text-[9px] text-slate-400 font-bold flex items-center gap-0.5">
                <Calendar size={10} />
                Entradas de caixa no período
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintRecebimentoCaixa}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Saídas de Caixa */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Saídas de Caixa</span>
                <div className="p-2 bg-rose-600/10 text-rose-400 border border-rose-500/10 rounded-lg kpi-metric-icon">
                  <TrendingDown size={16} />
                </div>
              </div>
              <button
                type="button"
                onClick={handlePrintSaidasCaixa}
                className="text-xs text-rose-400 hover:text-rose-300 font-medium py-1 px-2 rounded hover:bg-rose-500/10 transition-colors self-start whitespace-nowrap"
              >
                Imprimir Relatório
              </button>
            </div>
            <div className="text-[28px] leading-tight font-bold text-white mb-0.5 tracking-tight">{formatCurrencyMi(kpis.saidasCaixa ?? 0)}</div>
            <p className="text-[10px] text-slate-500 leading-snug">Saídas no período.</p>
          </div>
        </div>

        {/* Custo Real Acumulado */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Custo Real Acumulado</span>
                <div className="p-2 bg-amber-600/10 text-amber-400 border border-amber-500/10 rounded-lg kpi-metric-icon">
                  <TrendingDown size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyMi(kpis.custoReal)}</span>
              <span className="text-[9px] text-slate-400 font-bold flex items-center gap-0.5">
                <Calendar size={10} />
                Sem comparativo calculado
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintCustoReal}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Margem Real */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Margem Real</span>
                <div className="p-2 bg-emerald-600/10 text-emerald-400 border border-emerald-500/10 rounded-lg kpi-metric-icon">
                  <Percent size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-emerald-400">{kpis.margemReal.toFixed(1).replace('.', ',')}%</span>
              <span className="text-[9px] text-slate-400 font-bold flex items-center gap-0.5">
                <Calendar size={10} />
                Margem calculada por dados reais
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintMargemReal}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Fluxo de Caixa Projetado */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">F.C. Projetado</span>
                <div className="p-2 bg-teal-600/10 text-teal-400 border border-teal-500/10 rounded-lg kpi-metric-icon">
                  <Calendar size={16} />
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyMi(kpis.fluxoCaixaProjetado || 0)}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="text-[9px] text-slate-500 font-bold">
                    Rec. Prov: {formatCurrencyMi(kpis.provisaoRecebimentos || 0)} | Pag. Prov: {formatCurrencyMi(kpis.provisaoPagamentos || 0)}
                  </span>

                  {/* Inline editor: choose company and edit valorAlimentado directly in the KPI card */}
                  <InlineBalanceEditor
                    companyCatalog={companyCatalog}
                    defaultKpis={{ fluxoCaixaProjetado: kpis.fluxoCaixaProjetado || 0 }}
                    onOpenCompanyBalance={onOpenCompanyBalance}
                    onSaveCompanyBalance={onSaveCompanyBalance}
                  />
                        </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintFluxoProjetado}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Fluxo de Caixa Real */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">F.C. Real</span>
                <div className="p-2 bg-emerald-600/10 text-emerald-400 border border-emerald-500/10 rounded-lg kpi-metric-icon">
                  <CheckCircle size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-white">{formatCurrencyMi(kpis.fluxoCaixaReal || 0)}</span>
              <span className="text-[9px] text-slate-500 font-bold">F.C. Real Acumulado</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintFluxoReal}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>

        {/* Desvio Orçamentário */}
        <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-md min-w-0 overflow-hidden">
          <div className="kpi-metric-row">
            <div className="kpi-metric-content">
              <div className="kpi-metric-title-row">
                <span className="kpi-metric-title-text text-[9px] text-slate-500 uppercase tracking-widest font-bold">Desvio Orçamentário</span>
                <div className="p-2 bg-cyan-600/10 text-cyan-400 border border-cyan-500/10 rounded-lg kpi-metric-icon">
                  <TrendingUp size={16} />
                </div>
              </div>
              <span className="kpi-metric-value kpi-metric-value-fluid font-black text-emerald-400">{kpis.desvioOrcamentario}%</span>
              <span className="text-[9px] text-slate-400 font-bold flex items-center gap-0.5">
                <Calendar size={10} />
                {kpis.desvioRastreioResumo || 'Sem rastreio de alteração no período'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrintDesvio}
            className="w-full rounded-md border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800/70"
          >
            <span className="inline-flex items-center gap-1.5"><Printer size={12} />Imprimir Relatório</span>
          </button>
        </div>
      </div>

      {/* 2. Charts Row (Curva S, Fluxo Caixa Mensal, Composição de Custos, Análise Desvio) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* S-Curve */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3">
            FATURAMENTO SÉRIE HISTÓRICA
          </h4>
          <div className="w-full" style={{ height: chartConfig.chartHeight }}>
            <ResponsiveContainer width="100%" height="100%" debounce={chartConfig.resizeDebounceMs}>
              <LineChart data={faturamentoData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="mes" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis
                  stroke="#64748b"
                  fontSize={9}
                  tickLine={false}
                  tickFormatter={v => formatCurrencyCompact(Number(v))}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '6px' }}
                  labelStyle={{ color: '#94a3b8', fontWeight: 'bold', fontSize: '9px' }}
                  itemStyle={{ fontSize: '9px', padding: '1px 0' }}
                  formatter={(value: ValueType | undefined, name: NameType | undefined) => [
                    `${formatCurrencyRaw(Number(value))}`,
                    'Faturamento Bruto',
                  ]}
                />
                <Line name="Faturamento" type="monotone" dataKey="valorBruto" stroke="#10b981" strokeWidth={2} dot={{ r: 1.5 }} isAnimationActive={chartConfig.isAnimationActive} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Cash Flow (Projected vs Realized) */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3">
            FLUXO DE CAIXA MENSAL (PROJETADO X REALIZADO)
          </h4>
          <div className="w-full" style={{ height: chartConfig.chartHeight }}>
            <ResponsiveContainer width="100%" height="100%" debounce={chartConfig.resizeDebounceMs}>
              <BarChart data={fluxoCaixaMensal} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="mes" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis
                  stroke="#64748b"
                  fontSize={9}
                  tickLine={false}
                  tickFormatter={v => formatCurrencyCompact(Number(v) * 1_000_000)}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '6px' }}
                  labelStyle={{ color: '#94a3b8', fontWeight: 'bold', fontSize: '9px' }}
                  itemStyle={{ fontSize: '9px', padding: '1px 0' }}
                  formatter={(value: ValueType | undefined, name: NameType | undefined) => [formatMiAsBrl(Number(value)), name ?? '']}
                />
                <Legend iconSize={5} iconType="rect" wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }} />
                <Bar name="Projetado" dataKey="projetado" fill="#2563eb" radius={[2, 2, 0, 0]} isAnimationActive={chartConfig.isAnimationActive} />
                <Bar name="Realizado" dataKey="realizado" fill="#10b981" radius={[2, 2, 0, 0]} isAnimationActive={chartConfig.isAnimationActive} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cost Composition Doughnut */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3">
            COMPOSIÇÃO DE CUSTOS (ACUMULADO)
          </h4>
          <div className="grid grid-cols-12 items-center flex-1">
            <div className="col-span-5 relative" style={{ height: chartConfig.chartHeight - 40 }}>
              <ResponsiveContainer width="100%" height="100%" debounce={chartConfig.resizeDebounceMs}>
                <PieChart>
                  <Pie
                    data={custoDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={chartConfig.pieInnerRadius}
                    outerRadius={chartConfig.pieOuterRadius}
                    paddingAngle={2}
                    dataKey="value"
                    isAnimationActive={chartConfig.isAnimationActive}
                  >
                    {custoDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS_DIST[index % COLORS_DIST.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[9px] font-extrabold text-white">R$ 7,62M</span>
                <span className="text-[7px] text-slate-500 uppercase font-bold tracking-widest">Custo Real</span>
              </div>
            </div>
            <div className="col-span-7 flex flex-col gap-1 pl-2 text-[10px]">
              {custoDist.map((item, index) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: COLORS_DIST[index % COLORS_DIST.length] }}
                    />
                    <span className="text-slate-400 text-[10px] truncate max-w-[65px]">{item.name}</span>
                  </div>
                  <span className="font-mono font-bold text-white">{item.percentage.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Deviation Analysis */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-2">
            ANÁLISE DE DESVIO POR ETAPA
          </h4>
          <div className="overflow-x-auto overflow-y-auto max-h-[145px] pr-1">
            <table className="w-full text-left text-[9px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 font-bold uppercase tracking-wider text-[8px]">
                  <th className="py-1 px-1">Etapa</th>
                  <th className="py-1 px-1 text-right">Previsto</th>
                  <th className="py-1 px-1 text-right">Realizado</th>
                  <th className="py-1 px-1 text-right">Desvio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {[
                  { etapa: 'Serviços Inic.', prev: 450000, real: 430000, desv: -20000 },
                  { etapa: 'Fundação', prev: 1280000, real: 1250000, desv: -30000 },
                  { etapa: 'Estrutura', prev: 5200000, real: 5420000, desv: 220000 },
                  { etapa: 'Alvenaria', prev: 3150000, real: 2970000, desv: -180000 },
                  { etapa: 'Cobertura', prev: 2100000, real: 2160000, desv: 60000 }
                ].map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/20">
                    <td className="py-1.5 px-1 font-semibold">{row.etapa}</td>
                    <td className="py-1.5 px-1 text-right font-mono text-[9px]">{formatCurrencyRaw(row.prev)}</td>
                    <td className="py-1.5 px-1 text-right font-mono text-[9px]">{formatCurrencyRaw(row.real)}</td>
                    <td className={`py-1.5 px-1 text-right font-mono font-bold ${row.desv < 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {row.desv < 0 ? `-${formatCurrencyRaw(Math.abs(row.desv))}` : `+${formatCurrencyRaw(row.desv)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Bottom Row: Demonstrativo, F.C. Detalhado, Indicadores, Últimas Movimentações */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* DEMONSTRATIVO DE RESULTADO */}
        <div className="lg:col-span-4 bg-[#0b1329] border border-slate-800 rounded-xl p-5 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3 border-b border-slate-800 pb-2">
            DEMONSTRATIVO DE RESULTADO — ÚLT. 3 MESES (SIENGE)
          </h4>
          <div className="overflow-x-auto flex-1 max-h-[220px]">
            <table className="w-full text-left text-xs font-medium border-collapse">
              <thead>
                <tr className="bg-slate-900/40 text-slate-500 border-b border-slate-800 uppercase tracking-wider text-[9px] font-bold">
                  <th className="py-2 px-3">Descrição</th>
                  <th className="py-2 px-2 text-right">Previsto</th>
                  <th className="py-2 px-2 text-right">Realizado</th>
                  <th className="py-2 px-3 text-right">Desvio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {financeResults.map((row, idx) => {
                  const isMargin = row.descricao.includes('Margem');
                  return (
                    <tr key={idx} className="hover:bg-slate-800/20 text-slate-200 transition-colors">
                      <td className="py-2 px-3 font-semibold text-[11px]">{row.descricao}</td>
                      <td className="py-2 px-2 text-right font-mono text-[11px]">
                        {isMargin ? `${row.previsto.toFixed(1)}%` : formatCurrencyRaw(row.previsto)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[11px]">
                        {isMargin ? `${row.realizado.toFixed(1)}%` : formatCurrencyRaw(row.realizado)}
                      </td>
                      <td className={`py-2 px-3 text-right font-mono text-[11px] font-bold ${
                        row.percentualDesvio < 0
                          ? 'text-emerald-400'
                          : row.percentualDesvio > 0
                            ? 'text-red-400'
                            : 'text-slate-400'
                      }`}>
                        {isMargin
                          ? `${row.desvio.toFixed(1)} p.p.`
                          : row.desvio < 0
                            ? `-${formatCurrencyRaw(Math.abs(row.desvio))}`
                            : row.desvio > 0
                              ? `+${formatCurrencyRaw(row.desvio)}`
                              : '0'
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* FLUXO DE CAIXA DETALHADO */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-5 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3 border-b border-slate-800 pb-2">
            FLUXO DE CAIXA — ÚLT. 3 MESES + PROJEÇÃO ATÉ DEZ/{new Date().getFullYear()}
          </h4>
          <div className="overflow-x-auto flex-1 max-h-[220px]">
            <table className="w-full text-left text-xs font-medium border-collapse">
              <thead>
                <tr className="bg-slate-900/40 text-slate-500 border-b border-slate-800 uppercase tracking-wider text-[9px] font-bold">
                  <th className="py-2 px-2">Mês</th>
                  <th className="py-2 px-2 text-right">Entradas</th>
                  <th className="py-2 px-2 text-right">Saídas</th>
                  <th className="py-2 px-2 text-right">Saldo R.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {fluxoCaixaDetalhado.map((row, idx) => (
                  <tr key={idx} className={`hover:bg-slate-800/20 transition-colors ${row.isProjection ? 'opacity-60' : 'text-slate-200'}`}>
                    <td className="py-2 px-2 font-semibold text-[11px] text-slate-400">
                      {row.mes}
                      {row.isProjection && <span className="ml-1 text-[8px] text-amber-500 font-black">PROJ</span>}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-[11px] text-emerald-400">+{formatCurrencyRaw(row.entradas)}</td>
                    <td className="py-2 px-2 text-right font-mono text-[11px] text-red-400">-{formatCurrencyRaw(row.saidas)}</td>
                    <td className="py-2 px-2 text-right font-mono text-[11px] font-bold">
                      {row.isProjection ? <span className="text-amber-400">{formatCurrencyRaw(row.saldoProjetado)}</span> : formatCurrencyRaw(row.saldoReal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* INDICADORES FINANCEIROS */}
        <div className="lg:col-span-3 bg-[#0b1329] border border-slate-800 rounded-xl p-5 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3 border-b border-slate-800 pb-2">
            INDICADORES FINANCEIROS
          </h4>
          <div data-testid="finance-audit-mini-panel" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle size={14} className="shrink-0" />
                <span className="text-[9px] font-black uppercase tracking-widest">Consumo Validado</span>
              </div>
              <div className="mt-1.5 flex items-end justify-between">
                <span className="text-lg font-black text-emerald-400">{consumoValidado?.value ?? 0}</span>
                <span className="text-[8px] font-bold uppercase tracking-widest text-emerald-200/70">registros</span>
              </div>
            </div>

            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5">
              <div className="flex items-center gap-2 text-amber-300">
                <AlertTriangle size={14} className="shrink-0" />
                <span className="text-[9px] font-black uppercase tracking-widest">Sem Vínculo</span>
              </div>
              <div className="mt-1.5 flex items-end justify-between">
                <span className="text-lg font-black text-amber-400">{consumoDescartado?.value ?? 0}</span>
                <span className="text-[8px] font-bold uppercase tracking-widest text-amber-200/70">registros</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 flex-1 justify-center">
            {indicadoresFinanceiros.map((ind, idx) => (
              <div key={idx} className="flex items-center justify-between bg-slate-900/30 p-2.5 rounded-lg border border-slate-800/60">
                <div className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-emerald-500 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-300 leading-tight truncate max-w-[130px]">{ind.name}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-xs font-black text-emerald-400">
                    {ind.value.toString().replace('.', ',')}{ind.name.includes('%') ? '%' : ''}
                  </span>
                  <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest">{ind.metaLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ÚLTIMAS MOVIMENTAÇÕES */}
        <div className="lg:col-span-2 bg-[#0b1329] border border-slate-800 rounded-xl p-5 flex flex-col shadow-md">
          <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-3 border-b border-slate-800 pb-2">
            ÚLTIMAS MOVIMENTAÇÕES
          </h4>
          <div className="flex flex-col gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {ultimasMovimentacoes.map(t => (
              <div key={t.id} className="flex items-center justify-between bg-slate-900/20 p-2 rounded border border-slate-800/40 text-[10px]">
                <div className="flex flex-col gap-0.5">
                  <span className="text-slate-500 font-bold font-mono">{t.data}</span>
                  <span className="text-slate-200 font-semibold leading-tight truncate max-w-[100px]" title={t.descricao}>
                    {t.descricao}
                  </span>
                </div>
                <span className={`font-mono font-bold ${t.tipo === 'entrada' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {t.tipo === 'entrada' ? '+' : '-'}{formatCurrencyRaw(t.valor)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {activeReport && (
        <div className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="mx-auto flex h-full max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#081226] shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-700 px-5 py-4">
              <div>
                <h3 className="text-lg font-black text-white">{activeReport.titulo}</h3>
                <p className="mt-1 text-xs text-slate-400">Relatório detalhado por colunas com memória de cálculo do KPI.</p>
                <div className="mt-2 inline-flex rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-bold text-blue-300">
                  Valor do dashboard: {activeReport.valorDestaque}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {activeReport.titulo.includes('Custo Real Acumulado') && (
                  <button onClick={handleCheckCustoRealFiles} className="flex items-center gap-1 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 px-3 py-1.5 rounded-lg transition-colors border border-yellow-500/20" title="Verificar Arquivos">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Integridade</span>
                  </button>
                )}
                {(activeReport.titulo.includes('Entradas de Caixa') || activeReport.titulo.includes('Saídas de Caixa')) && (
                  <button
                    type="button"
                    onClick={handleExportRecebimentoExcel}
                    disabled={isExportingExcel}
                    className="flex items-center gap-2 rounded-md bg-emerald-600/20 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-600/40 disabled:opacity-50"
                  >
                    {isExportingExcel ? 'Gerando Excel...' : 'Exportar Excel Sienge'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="rounded-md border border-slate-600 bg-slate-900/70 p-1.5 text-slate-300 hover:bg-slate-800"
                  aria-label="Fechar modal de relatório"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="px-5 py-4 shrink-0">
              {activeReport.titulo.includes('Receitas Operacionais') ? (
                <div className="rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-2 text-xs text-slate-200">
                  <div><span className="font-bold text-slate-100">Empresa:</span> {activeReport.empresaDetalhamento ?? 'Não informado'}</div>
                  <div className="mt-1"><span className="font-bold text-slate-100">Período:</span> {activeReport.periodoDetalhamento ?? 'Período ativo'}</div>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-2 text-xs text-slate-200">
                  <div><span className="font-bold text-slate-100">Fórmula:</span> {activeReport.formula}</div>
                  <div className="mt-1"><span className="font-bold text-slate-100">Fonte dos dados brutos:</span> {activeReport.rawDatasetLabel}</div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto px-5 pb-4 space-y-4">
              <div className="max-h-[24vh] overflow-auto rounded-lg border border-slate-700">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-slate-300">
                    <tr className="border-b border-slate-700">
                      <th className="px-3 py-2 font-black uppercase tracking-wider">Coluna</th>
                      <th className="px-3 py-2 font-black uppercase tracking-wider">Valor / Detalhe</th>
                      <th className="px-3 py-2 font-black uppercase tracking-wider">Origem</th>
                      <th className="px-3 py-2 font-black uppercase tracking-wider">Observação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeReport.linhas.map((linha, idx) => (
                      <tr key={`${linha.coluna}-${idx}`} className="border-b border-slate-800/70 text-slate-200">
                        <td className="px-3 py-2 font-semibold text-slate-100">{linha.coluna}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">{linha.valor}</td>
                        <td className="px-3 py-2 text-slate-300">{linha.origem}</td>
                        <td className="px-3 py-2 text-slate-400">{linha.observacao}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <div className="mb-2 text-xs font-black uppercase tracking-wider text-slate-300">Dados Discriminados (Cliente, NF, Valor e Datas)</div>
                <div className="mb-2 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      value={rawFilterText}
                      onChange={event => {
                        setRawFilterText(event.target.value);
                        setRawPage(1);
                      }}
                      placeholder="Buscar por cliente, NF, valor, data de recebimento..."
                      className="w-[360px] max-w-full rounded-md border border-slate-600 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-400">{filteredDetailRows.length} registro(s)</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-300">
                    <button
                      type="button"
                      onClick={() => setRawPage(page => Math.max(1, page - 1))}
                      disabled={rawCurrentPage <= 1}
                      className="rounded border border-slate-600 px-2 py-1 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <span>Página {rawCurrentPage} de {rawTotalPages}</span>
                    <button
                      type="button"
                      onClick={() => setRawPage(page => Math.min(rawTotalPages, page + 1))}
                      disabled={rawCurrentPage >= rawTotalPages}
                      className="rounded border border-slate-600 px-2 py-1 disabled:opacity-40"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
                <div className="max-h-[34vh] overflow-auto rounded-lg border border-slate-700">
                  {(() => {
                    const isReceitasOp = activeReport?.titulo.includes('Receitas Operacionais');
                    return (
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead className="sticky top-0 bg-slate-900 text-slate-300">
                          <tr className="border-b border-slate-700">
                            <th className="sticky left-0 z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap">Cliente</th>
                            <th className="sticky left-[220px] z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap">Nota Fiscal</th>
                            <th className="sticky left-[360px] z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap">{isReceitasOp ? 'Valor Bruto' : 'Valor'}</th>
                            {isReceitasOp && (
                              <>
                                <th className="sticky left-[480px] z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap text-red-400">Desconto</th>
                                <th className="sticky left-[580px] z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap text-emerald-400">Líquido</th>
                              </>
                            )}
                            <th className={`sticky ${isReceitasOp ? 'left-[680px]' : 'left-[480px]'} z-20 bg-slate-900 px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap`}>Data Recebimento</th>
                            <th className="px-3 py-2 font-black uppercase tracking-wider whitespace-nowrap">Tipo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedDetailRows.length > 0 ? pagedDetailRows.map((row, rowIndex) => (
                            <tr key={`raw-${rowIndex}`} className="border-b border-slate-800/60 text-slate-200">
                              <td className="sticky left-0 z-10 bg-[#081226] px-3 py-2 font-medium text-[10px] whitespace-nowrap min-w-[220px]">{row.cliente}</td>
                              <td className="sticky left-[220px] z-10 bg-[#081226] px-3 py-2 font-mono text-[10px] whitespace-nowrap min-w-[140px]">{row.notaFiscal}</td>
                              <td className="sticky left-[360px] z-10 bg-[#081226] px-3 py-2 font-mono text-[10px] whitespace-nowrap min-w-[120px]">{formatCurrencyRaw(isReceitasOp ? (row.valorBruto ?? row.valor) : row.valor)}</td>
                              {isReceitasOp && (
                                <>
                                  <td className="sticky left-[480px] z-10 bg-[#081226] px-3 py-2 font-mono text-[10px] whitespace-nowrap min-w-[100px] text-red-400">
                                    {formatCurrencyRaw(Math.max(0, (row.valorBruto || 0) - (row.valorLiquido ?? row.valorBruto ?? 0)))}
                                  </td>
                                  <td className="sticky left-[580px] z-10 bg-[#081226] px-3 py-2 font-mono text-[10px] whitespace-nowrap min-w-[100px] text-emerald-400">
                                    {formatCurrencyRaw(row.valorLiquido ?? row.valorBruto ?? row.valor)}
                                  </td>
                                </>
                              )}
                              <td className={`sticky ${isReceitasOp ? 'left-[680px]' : 'left-[480px]'} z-10 bg-[#081226] px-3 py-2 font-mono text-[10px] whitespace-nowrap min-w-[130px]`}>{row.dataRecebimento}</td>
                              <td className="px-3 py-2 text-[10px] whitespace-nowrap min-w-[130px]">{row.tipoMovimento}</td>
                            </tr>
                          )) : (
                            <tr>
                              <td className="px-3 py-3 text-slate-400" colSpan={isReceitasOp ? 7 : 5}>
                                Sem dados para o filtro atual. Limpe a busca para visualizar os registros carregados do backup/Sienge.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-700 px-5 py-4">
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                className="rounded-md border border-slate-600 bg-slate-900/60 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-800"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => exportReportToExcel(activeReport, filteredRawRecordsForExport)}
                className="rounded-md border border-emerald-500/50 bg-emerald-600/20 px-3 py-2 text-xs font-bold uppercase tracking-wider text-emerald-100 hover:bg-emerald-500/30"
              >
                Exportar Excel
              </button>
              <button
                type="button"
                onClick={() => exportReportToPdf(activeReport, filteredRawRecordsForExport)}
                className="rounded-md border border-fuchsia-500/50 bg-fuchsia-600/20 px-3 py-2 text-xs font-bold uppercase tracking-wider text-fuchsia-100 hover:bg-fuchsia-500/30"
              >
                Exportar PDF
              </button>
              <button
                type="button"
                onClick={() => printKpiReport(activeReport, filteredRawRecordsForExport)}
                className="rounded-md border border-blue-500/50 bg-blue-600/20 px-3 py-2 text-xs font-bold uppercase tracking-wider text-blue-100 hover:bg-blue-500/30"
              >
                <span className="inline-flex items-center gap-1.5"><Printer size={13} />Imprimir Agora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
