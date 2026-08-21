import {
  LISTA_CLIENTES,
  LISTA_OBRAS,
  LISTA_PERIODOS,
  LISTA_RESPONSAVEIS,
  getDashboardData,
} from './data';
import { siengeGet } from './api/siengeApi';
import { FilterState, FinanceIndicator, FinanceTransaction, Project5DDetails } from './types';
import {
  aggregateOperationalCashFlow,
  aggregateProjectedReceipts,
  buildDesvioTraceFromReceivables,
  sumPlannedPaymentsInRange,
  computeReceitaComparativo,
  computeDesvioOrcamentarioPercent,
  computeFluxoCaixaProjetado,
  computeFluxoCaixaReal,
  computeMargens,
  computeReceitaFaturada,
  computeSafeMoMPercent,
  isOperationalStatement,
  isProjectedOperationalMovement,
  ReceitaComparativoMode,
} from './modules/financeiro/kpis';
import {
  RECEITA_OPERACIONAL_DOWNLOAD_API,
  RECEITA_OPERACIONAL_SIENGE_ENDPOINT,
  RECEITA_OPERACIONAL_SIENGE_PAGE,
  RECEITA_OPERACIONAL_SYNC_API,
  RECEBIMENTO_CAIXA_DOWNLOAD_API,
  RECEBIMENTO_CAIXA_SIENGE_ENDPOINT,
  RECEBIMENTO_CAIXA_SIENGE_TITLE,
  RECEBIMENTO_CAIXA_SYNC_API,
} from './modules/financeiro/services/receitaOperacionalSource';

type BancoCollection<T> = {
  items?: T[];
};

type FinanceDataset<T> = {
  items?: T[];
  total?: number;
  pages?: number;
  fetchedAt?: string;
  endpointUsed?: string | null;
};

type OfficialOperationalRevenueMonth = {
  month?: string;
  mes?: string;
  period?: string;
  competencia?: string;
  gross?: number;
  net?: number;
  valorLiquido?: number;
  valorBruto?: number;
  valor_bruto?: number;
  total?: number;
  value?: number;
  valor_liquido?: number;
  totalLiquido?: number;
};

type Enterprise = {
  id: number;
  name: string;
  companyId?: number;
  companyName?: string;
  cnpj?: string | null;
  type?: string;
  adress?: string | null;
  creationDate?: string | null;
  modificationDate?: string | null;
  createdBy?: string | null;
  modifiedBy?: string | null;
  buildingTypeDescription?: string | null;
  enterpriseObservation?: string | null;
  commercialName?: string | null;
};

type Customer = {
  id: number;
  name: string;
  fantasyName?: string | null;
  tradeName?: string | null;
  state?: string | null;
  addresses?: Array<{
    state?: string | null;
    city?: string | null;
    neighborhood?: string | null;
    streetName?: string | null;
  }>;
};

type Company = {
  id: number;
  name: string;
  tradeName?: string | null;
};

type PurchaseOrder = {
  id: number;
  formattedPurchaseOrderId?: string;
  status?: string;
  authorized?: boolean;
  deliveryLate?: boolean;
  supplierId?: number | null;
  buildingId?: number | null;
  costCenterId?: number | null;
  buyerId?: string | null;
  date?: string | null;
  totalAmount?: number;
  internalNotes?: string | null;
  notes?: string | null;
  paymentCondition?: string | null;
  createdAt?: string | null;
};

type CheckingAccount = {
  accountNumber?: string;
  accountName?: string | null;
  accountType?: { id?: string; description?: string };
  agencyNumber?: string | null;
  bankNumber?: string | null;
  bankName?: string | null;
  companyId?: number;
  companyName?: string;
  accountStatus?: string;
};

type AccountBalance = {
  companyId?: number;
  companyName?: string;
  accountNumber?: string;
  accountName?: string | null;
  balance?: number;
  date?: string | null;
};

export type AccountStatement = {
  id?: number;
  companyId?: number;
  accountNumber?: string;
  date?: string | null;
  description?: string | null;
  documentNumber?: string | null;
  value?: number;
  balance?: number;
  type?: string | null;
  statementType?: string | null;
  statementTypeNotes?: string | null;
};

type BankMovement = {
  id?: number | string;
  companyId?: number;
  buildingId?: number | null;
  costCenterId?: number | null;
  accountNumber?: string;
  accountName?: string;
  date?: string | null;
  movementDate?: string | null;
  accountingDate?: string | null;
  issueDate?: string | null;
  emissionDate?: string | null;
  invoiceDate?: string | null;
  documentIssueDate?: string | null;
  paymentDate?: string | null;
  settlementDate?: string | null;
  documentNumber?: string | null;
  description?: string | null;
  history?: string | null;
  notes?: string | null;
  type?: string | null;
  movementType?: string | null;
  entryType?: string | null;
  value?: number;
  amount?: number;
  createdAt?: string | null;
};

type PurchaseInvoice = {
  id?: number | string;
  buildingId?: number | null;
  issueDate?: string | null;
  emissionDate?: string | null;
  invoiceDate?: string | null;
  date?: string | null;
  totalAmount?: number;
  totalValue?: number;
  netAmount?: number;
  netValue?: number;
  value?: number;
  amount?: number;
};

export type AccountsPayableInstallmentMovement = {
  paymentDate?: string | null;
  movementDate?: string | null;
  date?: string | null;
  value?: number;
  amount?: number;
  paidAmount?: number;
};

export type AccountsPayableInstallment = {
  id?: number | string;
  buildingId?: number | null;
  dueDate?: string | null;
  paymentDate?: string | null;
  status?: string | null;
  paymentStatus?: string | null;
  documentType?: string | null;
  documentOrigin?: string | null;
  originType?: string | null;
  sourceDocumentType?: string | null;
  totalAmount?: number;
  nominalAmount?: number;
  amount?: number;
  value?: number;
  balanceAmount?: number;
  openAmount?: number;
  remainingAmount?: number;
  outstandingAmount?: number;
  paidAmount?: number;
  bankMovements?: AccountsPayableInstallmentMovement[];
  movements?: AccountsPayableInstallmentMovement[];
};

type FinanceSnapshot = {
  fetchedAt?: string;
  periodoFiltro?: { startDate?: string; endDate?: string };
  datasets?: {
    contasCorrentes?: FinanceDataset<CheckingAccount>;
    saldosContas?: FinanceDataset<AccountBalance>;
    extratoContas?: FinanceDataset<AccountStatement>;
    notasFiscaisCompra?: FinanceDataset<PurchaseInvoice>;
    contasPagarParcelas?: FinanceDataset<AccountsPayableInstallment>;
    contasReceberParcelas?: FinanceDataset<Record<string, unknown>>;
    contasReceberOperacional?: FinanceDataset<Record<string, unknown>>;
    receitaOperacionalOficialMensal?: FinanceDataset<OfficialOperationalRevenueMonth>;
    movimentacoesCaixaBancos?: FinanceDataset<BankMovement>;
    custoReal?: FinanceDataset<Record<string, unknown>>;
  };
  errors?: Array<{ resource?: string; path?: string; status?: number | null; message?: string }>;
};

export type PurchaseOrderItem = {
  orderId?: number | null;
  orderNumber?: string | null;
  buildingId?: number | null;
  supplierId?: number | null;
  supplierName?: string | null;
  date?: string | null;
  status?: string;
  authorized?: boolean;
  deliveryLate?: boolean;
  internalNotes?: string;
  resourceId?: string | null;
  resourceDescription?: string | null;
  quantity?: number;
  unitPrice?: number | null;
  totalPrice?: number | null;
  unit?: string | null;
};

export type ComprasItensSnapshot = {
  fetchedAt?: string;
  period?: string;
  totalOrders?: number;
  total?: number;
  errors?: number;
  items?: PurchaseOrderItem[];
};

export type UsuarioItem = {
  id: string;
  nome: string;
  fontes: string[];
  ultimaObra?: string;
  ultimoPedido?: string;
};

export type RhSnapshot = {
  fetchedAt?: string;
  datasets?: {
    funcionarios?: FinanceDataset<unknown>;
    cargos?: FinanceDataset<unknown>;
    departamentos?: FinanceDataset<unknown>;
  };
  errors?: Array<{ resource?: string; path?: string; status?: number | null; message?: string }>;
};

export type FluxoCaixaSnapshot = {
  fetchedAt?: string;
  datasets?: {
    balances?: FinanceDataset<unknown>;
    movements?: FinanceDataset<unknown>;
    payables?: FinanceDataset<unknown>;
    receivables?: FinanceDataset<unknown>;
  };
  errors?: Array<{ resource?: string; path?: string; status?: number | null; message?: string }>;
};

export type SiengeBancoSnapshot = {
  obras: BancoCollection<Enterprise>;
  clientes: BancoCollection<Customer>;
  empresas: BancoCollection<Company>;
  compras: BancoCollection<PurchaseOrder>;
  financeiro: FinanceSnapshot;
  usuarios: BancoCollection<UsuarioItem> & { status?: string; message?: string; fetchedAt?: string };
  insumos: BancoCollection<unknown>;
  comprasItens?: ComprasItensSnapshot;
  rh?: RhSnapshot;
  fluxoCaixa?: FluxoCaixaSnapshot;
};

export type DashboardFilterOptions = {
  obras: string[];
  periodos: string[];
  clientes: string[];
  empresas: string[];
  responsaveis: string[];
  empresaToObrasMap?: Record<string, string[]>;
};

const DEFAULT_FILTER_OPTIONS: DashboardFilterOptions = {
  obras: LISTA_OBRAS,
  periodos: LISTA_PERIODOS,
  clientes: LISTA_CLIENTES,
  empresas: ['Todas'],
  responsaveis: LISTA_RESPONSAVEIS,
};

const CATEGORY_LABELS = [
  'Serviços Iniciais',
  'Fundação',
  'Estrutura',
  'Alvenaria',
  'Cobertura',
  'Instalações',
  'Acabamentos',
  'Entrega',
];

function uniqueSorted(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value && value.trim())).map(value => value.trim()))]
    .sort((left, right) => left.localeCompare(right, 'pt-BR'));
}

function getCompanyDisplayName(company: Company) {
  return company.tradeName?.trim() || company.name?.trim() || `Empresa ${company.id}`;
}

function parseNumericId(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function getRecordCompanyId(record: Record<string, unknown>) {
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
}

function getRecordCompanyName(record: Record<string, unknown>) {
  const candidates = [
    record.companyName,
    record.companyTradeName,
    record.tradeName,
    typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).name : null,
    typeof record.company === 'object' && record.company ? (record.company as Record<string, unknown>).tradeName : null,
  ];

  return candidates.find((value): value is string => typeof value === 'string' && value.trim() !== '')?.trim() || '';
}

function normalizeLookupText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function parseBrDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) {
    return null;
  }

  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatMillionsOrThousands(value: number) {
  const miValue = value / 1_000_000;
  const absMi = Math.abs(miValue);
  if (absMi >= 1) {
    const unidade = absMi >= 2 ? 'Milhões' : 'Milhão';
    return `R$ ${miValue.toFixed(2).replace('.', ',')} ${unidade}`;
  }

  const mil = Math.round(value / 1_000);
  return `R$ ${mil.toLocaleString('pt-BR')} Mil`;
}

function getCustomerState(customer: Customer) {
  const candidateStates = [
    customer.state,
    customer.addresses?.[0]?.state,
  ];

  return candidateStates.find(state => Boolean(state && state.trim()))?.trim().toUpperCase() || '';
}

function getCustomerLookupNames(customer: Customer) {
  return [customer.name, customer.fantasyName, customer.tradeName]
    .filter((value): value is string => Boolean(value && value.trim()))
    .map(value => normalizeLookupText(value));
}

function findCustomerStateByProjectName(projectName: string, customers: Customer[]) {
  const normalizedProjectName = normalizeLookupText(projectName);

  for (const customer of customers) {
    const state = getCustomerState(customer);
    if (!state) {
      continue;
    }

    for (const candidate of getCustomerLookupNames(customer)) {
      if (candidate === normalizedProjectName || candidate.includes(normalizedProjectName) || normalizedProjectName.includes(candidate)) {
        return state;
      }
    }
  }

  return '';
}

function getProjectProgress(project: Project5DDetails) {
  if (project.cronograma.length === 0) {
    return 0;
  }

  return project.cronograma.reduce((sum, etapa) => sum + etapa.concluido, 0) / project.cronograma.length;
}

function getProjectExecutedValue(project: Project5DDetails) {
  return project.valorContratado * (getProjectProgress(project) / 100);
}

function getProjectRealCost(project: Project5DDetails) {
  return project.custosEtapa.reduce((sum, etapa) => sum + etapa.realizado, 0);
}

function getProjectMargin(project: Project5DDetails) {
  if (project.valorContratado === 0) {
    return 0;
  }

  return ((project.valorContratado - getProjectRealCost(project)) / project.valorContratado) * 100;
}

function getProjectRiskScore(project: Project5DDetails) {
  const progressPenalty = (100 - getProjectProgress(project)) * 0.32;
  const delayPenalty = project.datas.atrasoDias * 1.8;
  const marginPenalty = Math.max(0, -getProjectMargin(project)) * 0.45;

  return Math.round(clampNumber(100 - progressPenalty - delayPenalty - marginPenalty, 0, 100));
}

function getProjectDueDate(project: Project5DDetails) {
  return parseBrDate(project.datas.terminoPrevisto);
}

export function parseIsoDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const parsedIso = new Date(Number(year), Number(month) - 1, Number(day), 12, 0, 0, 0);
    return Number.isNaN(parsedIso.getTime()) ? null : parsedIso;
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const [, day, month, year] = brMatch;
    const parsedBr = new Date(Number(year), Number(month) - 1, Number(day));
    return Number.isNaN(parsedBr.getTime()) ? null : parsedBr;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toYearMonth(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function parseYearMonth(value: unknown) {
  const text = String(value ?? '').trim();
  if (!text) {
    return null;
  }

  const isoMatch = /^(\d{4})-(\d{2})$/.exec(text);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}`;
  }

  const brMatch = /^(\d{2})\/(\d{4})$/.exec(text);
  if (brMatch) {
    return `${brMatch[2]}-${brMatch[1]}`;
  }

  return null;
}

function getMonthLastDay(yearMonth: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) {
    return 31;
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getFilterDateRange(periodo: FilterState['periodo'], referenceDate: Date) {
  if (periodo === 'Este Mês') {
    return {
      start: new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1),
      end: new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0, 23, 59, 59, 999),
    };
  }

  if (periodo === 'Último Trimestre') {
    const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 2, 1);
    const end = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }

  if (periodo === 'Ano de 2026') {
    return {
      start: new Date(2026, 0, 1),
      end: new Date(2026, 11, 31, 23, 59, 59, 999),
    };
  }

  return {
    start: new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1),
    end: new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0, 23, 59, 59, 999),
  };
}

export function dateInRange(date: Date | null, start: Date, end: Date) {
  if (!date) return false;
  return date >= start && date <= end;
}

function shiftDateByMonths(source: Date, months: number) {
  const shifted = new Date(source);
  shifted.setMonth(shifted.getMonth() + months);
  return shifted;
}

function pickNumericValue(source: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const raw = source[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw;
    }

    if (typeof raw === 'string') {
      const normalized = raw.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
      const parsed = Number(normalized);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return 0;
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase();
}

function isInvoiceDocument(installment: AccountsPayableInstallment) {
  const tags = [
    installment.documentType,
    installment.documentOrigin,
    installment.originType,
    installment.sourceDocumentType,
  ]
    .map(normalizeText)
    .join(' ');

  return /(NF|NOTA\s*FISCAL|INVOICE)/.test(tags);
}

export function isOpenOrPartialStatus(installment: AccountsPayableInstallment) {
  const status = normalizeText(installment.paymentStatus || installment.status);
  return /(ABERTO|OPEN|PARCIAL|PARTIAL|PENDENTE|PENDING|A\s*VENCER|TO\s*DUE)/.test(status);
}

export function getInstallmentDueDate(installment: AccountsPayableInstallment) {
  return parseIsoDate(installment.dueDate);
}

export function getInstallmentRemainingAmount(installment: AccountsPayableInstallment) {
  const remaining = pickNumericValue(installment as Record<string, unknown>, [
    'balanceAmount',
    'openAmount',
    'remainingAmount',
    'outstandingAmount',
  ]);

  if (remaining > 0) {
    return remaining;
  }

  const nominal = pickNumericValue(installment as Record<string, unknown>, [
    'totalAmount',
    'nominalAmount',
    'amount',
    'value',
  ]);
  const paid = pickNumericValue(installment as Record<string, unknown>, ['paidAmount']);
  return Math.max(0, nominal - paid);
}

function getInstallmentPlannedAmount(installment: AccountsPayableInstallment) {
  return Math.abs(pickNumericValue(installment as Record<string, unknown>, [
    'totalAmount',
    'nominalAmount',
    'amount',
    'value',
  ]));
}

function getReceivableDueDate(entry: Record<string, unknown>) {
  return parseIsoDate(
    (entry.dueDate as string | undefined)
    || (entry.expectedDate as string | undefined)
    || (entry.forecastDate as string | undefined)
    || (entry.paymentDate as string | undefined)
    || (entry.date as string | undefined)
    || null,
  );
}

function getReceivableIssueDate(entry: Record<string, unknown>) {
  return parseIsoDate(
    (entry.issueDate as string | undefined)
    || (entry.emissionDate as string | undefined)
    || (entry.invoiceDate as string | undefined)
    || (entry.documentIssueDate as string | undefined)
    || (entry.date as string | undefined)
    || (entry.createdAt as string | undefined)
    || null,
  );
}

function getReceivableScopeId(entry: Record<string, unknown>) {
  const directCandidates = [
    entry.buildingId,
    entry.costCenterId,
    entry.costCentersId,
    entry.destinationCostCenterId,
  ];

  for (const candidate of directCandidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }

    if (typeof candidate === 'string' && candidate.trim() !== '') {
      const parsed = Number(candidate);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

function getReceivablePlannedAmount(entry: Record<string, unknown>) {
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
}

function getReceivableNetAmount(entry: Record<string, unknown>) {
  return pickNumericValue(entry, ['netValue', 'netAmount', 'valorLiquido', 'valor_liquido']);
}

function hasOperationalInvoiceDocument(entry: Record<string, unknown>) {
  const rawNumber = [
    entry.documentNumber,
    entry.number,
    entry.invoiceNumber,
    entry.nfNumber,
    entry.nfeNumber,
    entry.billId,
  ]
    .map(value => String(value ?? '').trim())
    .find(value => value !== '');

  if (!rawNumber || !/\d/.test(rawNumber)) {
    return false;
  }

  const docTag = normalizeText([
    entry.documentId,
    entry.documentType,
    entry.sourceDocumentType,
    entry.documentOrigin,
    entry.originType,
    entry.statementTypeNotes,
    rawNumber,
  ]
    .map(value => String(value ?? ''))
    .join(' '));

  if (/(NFSE|NFS\s*-?\s*E|\bNFS\b|\bNF\b|NOTA\s*FISCAL|\bNFE\b|NF\s*-?\s*E|\bDANFE\b)/.test(docTag)) {
    return true;
  }

  const nonFiscalTag = normalizeText([
    entry.documentNumber,
    entry.title,
    entry.description,
    entry.history,
    entry.notes,
    entry.statementTypeNotes,
  ]
    .map(value => String(value ?? ''))
    .join(' '));

  const issueDateStr = String(entry.issueDate || entry.dataEmissao || entry.date || entry.createdAt || '');
  const isJulyOrLater = issueDateStr >= '2026-07';

  if (isJulyOrLater) {
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|FIDC|FUNDO\s*DE\s*INVESTIMENTO|ENTRADA\s*DE\s*CREDITO|ENTRADA\s*DE\s*CR[EÉ]DITO|ENTRADA\s*DE\s*CAIX|ENTRADA\s*CAIXA|ENTRADA\s*DINHEIRO|FOLHA\s*DE\s*PAGAMENTO|ORIGEM|INSS|INSTITUTO\s*NACIONAL|INSTITUTO\s*FEDERAL|SECRETARIA\s*DE\s*FAZENDA)/.test(nonFiscalTag)) {
      return false;
    }
  } else {
    // Keep the old rule exactly as it was for previous months
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE)/.test(nonFiscalTag)) {
      return false;
    }
  }
  if (isJulyOrLater) {
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|FIDC|FUNDO\s*DE\s*INVESTIMENTO|ENTRADA\s*DE\s*CREDITO|ENTRADA\s*DE\s*CR[EÉ]DITO|ENTRADA\s*DE\s*CAIX|ENTRADA\s*CAIXA|ENTRADA\s*DINHEIRO|FOLHA\s*DE\s*PAGAMENTO|ORIGEM|INSS|INSTITUTO\s*NACIONAL|INSTITUTO\s*FEDERAL|SECRETARIA\s*DE\s*FAZENDA)/.test(nonFiscalTag)) {
      return false;
    }
  } else {
    // Keep the old rule exactly as it was for previous months
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE)/.test(nonFiscalTag)) {
      return false;
    }
  }

  return true;
}

function isOperationalReceivableBySiengeFilter(entry: Record<string, unknown>) {
  const selectionTypeRaw = entry.selectionType;
  const selectionType = typeof selectionTypeRaw === 'string' ? selectionTypeRaw.toUpperCase() : null;

  const originCandidates = [
    entry.originsIds,
    entry.originsId,
    entry.originId,
  ].filter(value => value !== undefined && value !== null);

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

  const typeTag = normalizeText(entry.type ?? entry.statementType ?? entry.entryType ?? entry.movementType);
  const hasType = typeTag !== '';
  const isOutflowType = /(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE)/.test(typeTag);
  const isInflowType = /(ENTRADA|RECEITA|INCOME|CREDIT|CR[EÉ]DITO)/.test(typeTag);
  const isOperationalInflow = !hasType || (isInflowType && !isOutflowType);
  const movementTag = normalizeText(
    [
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
    ]
      .map(value => String(value ?? ''))
      .join(' '),
  );
  const isInternalMovement = /(TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|SALDO\s*INICIAL|ENTRADA\s*DE\s*CAIXA|CTR\s*1356)/.test(movementTag);

  return isIssueSelection
    && hasCR
    && isOperationalInflow
    && !isInternalMovement
    && hasOperationalInvoiceDocument(entry);
}

function getInvoiceIssueDate(invoice: PurchaseInvoice) {
  return parseIsoDate(invoice.issueDate || invoice.emissionDate || invoice.invoiceDate || invoice.date);
}

function getInvoiceAmount(invoice: PurchaseInvoice) {
  return pickNumericValue(invoice as Record<string, unknown>, [
    'itemsTotalAmount',
    'totalAmount',
    'totalValue',
    'netAmount',
    'netValue',
    'productsAmount',
    'eletronicInvoiceAmount',
    'value',
    'amount',
  ]);
}

function getInstallmentPaidAmountInRange(
  installment: AccountsPayableInstallment,
  start: Date,
  end: Date,
) {
  const movementCandidates = [installment.bankMovements, installment.movements].find(Array.isArray) || [];
  const movementAmount = movementCandidates.reduce((sum, movement) => {
    const movementDate = parseIsoDate(movement.paymentDate || movement.movementDate || movement.date);
    if (!dateInRange(movementDate, start, end)) {
      return sum;
    }

    const value = pickNumericValue(movement as Record<string, unknown>, ['value', 'amount', 'paidAmount']);
    return sum + Math.abs(value);
  }, 0);

  if (movementAmount > 0) {
    return movementAmount;
  }

  const paymentDate = parseIsoDate(installment.paymentDate);
  if (!dateInRange(paymentDate, start, end)) {
    return 0;
  }

  return Math.abs(pickNumericValue(installment as Record<string, unknown>, ['paidAmount', 'amount', 'value', 'totalAmount']));
}

function getBankMovementDate(movement: BankMovement) {
  return parseIsoDate(movement.date || movement.movementDate || movement.accountingDate || movement.createdAt);
}

function getBankMovementProjectionDate(movement: BankMovement) {
  return parseIsoDate(
    movement.paymentDate ||
    movement.settlementDate ||
    movement.date ||
    movement.movementDate ||
    movement.accountingDate ||
    movement.createdAt,
  );
}

function getBankMovementAmount(movement: BankMovement) {
  return pickNumericValue(movement as Record<string, unknown>, ['value', 'amount']);
}

function getOperationalRevenueDate(movement: BankMovement) {
  return parseIsoDate(
    movement.issueDate ||
    movement.emissionDate ||
    movement.invoiceDate ||
    movement.documentIssueDate ||
    movement.date ||
    movement.movementDate ||
    movement.accountingDate ||
    movement.createdAt,
  );
}

function getOperationalRevenueAmount(movement: BankMovement) {
  return Math.abs(
    pickNumericValue(movement as Record<string, unknown>, [
      'value',
      'amount',
    ]),
  );
}

function isOperationalRevenueInvoiceMovement(movement: BankMovement) {
  const record = movement as Record<string, unknown>;
  const tags = [
    movement.documentNumber,
    movement.description,
    movement.history,
    movement.notes,
    record.documentType,
    record.sourceDocumentType,
    record.documentOrigin,
    record.originType,
    record.invoiceNumber,
    record.nfNumber,
    record.nfeNumber,
    record.documentId,
    record.title,
  ]
    .map(normalizeText)
    .join(' ');

  return /(\bNF\s*-?\s*E\b|\bNFE\b|\bNF\b|NOTA\s*FISCAL|\bDANFE\b)/.test(tags);
}

export function getAccountStatementDate(statement: AccountStatement) {
  return parseIsoDate(statement.date);
}

export function getAccountStatementAmount(statement: AccountStatement) {
  return Math.abs(pickNumericValue(statement as Record<string, unknown>, ['value', 'amount']));
}

export function isAccountStatementOutflow(statement: AccountStatement) {
  const tag = normalizeText(statement.type || statement.statementType || statement.statementTypeNotes);

  if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|PAGAMENTO|PAGTO|EXPENSE)/.test(tag)) {
    return true;
  }

  if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|RECEBIMENTO|INCOME)/.test(tag)) {
    return false;
  }

  return (statement.value ?? 0) < 0;
}

export function getCustoRealEntryDate(entry: Record<string, unknown>) {
  const dateCandidate =
    (entry.eventDate as string | undefined) ||
    (entry.date as string | undefined) ||
    (entry.paymentDate as string | undefined) ||
    (entry.movementDate as string | undefined) ||
    (entry.accountingDate as string | undefined) ||
    (entry.dueDate as string | undefined) ||
    null;

  return parseIsoDate(dateCandidate);
}

function getCustoRealEntryAmount(entry: Record<string, unknown>) {
  return Math.abs(pickNumericValue(entry, ['eventAmount', 'amount', 'value', 'paidAmount', 'totalAmount', 'nominalAmount']));
}

export function getCustoRealEntryScopeId(entry: Record<string, unknown>) {
  const directCandidates = [
    entry.buildingId,
    entry.costCenterId,
    entry.destinationCostCenterId,
  ];

  for (const candidate of directCandidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }

    if (typeof candidate === 'string' && candidate.trim() !== '') {
      const parsed = Number(candidate);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  const raw = entry.raw as Record<string, unknown> | undefined;
  const description = String(entry.description ?? raw?.description ?? '');
  const normalizedDescription = description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const destinationMatch = normalizedDescription.match(/DESTINO\s*(\d+)/i);
  if (destinationMatch) {
    const parsedDestination = Number(destinationMatch[1]);
    if (Number.isFinite(parsedDestination)) {
      return parsedDestination;
    }
  }

  return null;
}

export function isValidCustoRealEntry(entry: Record<string, unknown>) {
  const eventType = String(entry.eventType || '');
  const category = String(entry.category || '');
  const isCusto = eventType === 'CONSUMO_ESTOQUE' || category === 'CONSUMO_ESTOQUE' || eventType === 'DESEMBOLSO_REAL';
  const raw = entry.raw as Record<string, unknown> | undefined;
  const statementType = normalizeText(raw?.statementType);
  const statementTypeNotes = normalizeText(raw?.statementTypeNotes);
  const description = normalizeText(entry.description ?? raw?.description);

  if (isCusto) {
    return true;
  }

  const stockSignals = /(ESTOQUE|TRANSF|TRANSFER|CONSUMO)/;
  const outflowSignals = /(SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE|DESPESA)/;

  return stockSignals.test(`${statementType} ${statementTypeNotes} ${description}`)
    && outflowSignals.test(`${statementType} ${description}`);
}

function isBankMovementInflow(movement: BankMovement) {
  const tag = normalizeText(movement.type || movement.movementType || movement.entryType);

  if (/(RECEITA|ENTRADA|CREDIT|CR[EÉ]DITO|INCOME)/.test(tag)) {
    return true;
  }

  if (/(DESPESA|SA[IÍ]DA|DEBIT|D[EÉ]BITO|EXPENSE)/.test(tag)) {
    return false;
  }

  return getBankMovementAmount(movement) > 0;
}

export function formatDateBR(value?: string | null) {
  const parsed = parseIsoDate(value);
  if (!parsed) {
    return '-';
  }

  return parsed.toLocaleDateString('pt-BR');
}

function monthLabel(date: Date) {
  return date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
}

function classifyEnterpriseType(name: string) {
  const upper = name.toUpperCase();
  if (/(PREFEITURA|IFCE|ESCOLA|UNIVERSIDADE|HOSPITAL|MUNICIPAL|ESTADUAL|FEDERAL)/.test(upper)) {
    return 'Obra Pública';
  }

  return 'Obra Privada';
}

function derivePurchaseCategory(order: PurchaseOrder) {
  const text = `${order.internalNotes || ''} ${order.notes || ''}`.toUpperCase();

  if (/(ACO|FERRO|TELHA|METAL)/.test(text)) return 'Aço e Ferragens';
  if (/(CIMENTO|CONCRETO|ARGAMASSA|BRITA|AREIA)/.test(text)) return 'Concreto e Cimento';
  if (/(FIO|CABO|ELETR|HIDRA|TUBO|PVC)/.test(text)) return 'Instalações';
  if (/(CERAM|PORCEL|GESSO|PISO|TINTA|PORTA|JANELA)/.test(text)) return 'Acabamentos';
  if (/(MAQUINA|EQUIP|BETONEIRA|ANDAIME|FERRAMENTA)/.test(text)) return 'Equipamentos';

  return 'Outros';
}

function buildMonthlySeries(orders: PurchaseOrder[]) {
  const sourceOrders = orders.filter(order => parseIsoDate(order.date));
  const fallbackMonths = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  if (sourceOrders.length === 0) {
    return fallbackMonths.map(mes => ({ mes, total: 0 }));
  }

  const latestDate = sourceOrders
    .map(order => parseIsoDate(order.date) as Date)
    .sort((left, right) => left.getTime() - right.getTime())
    .at(-1) as Date;

  const year = latestDate.getFullYear();
  // Always use 2026 if the latest data is from 2025 or earlier (data migration)
  const targetYear = year < 2026 ? 2026 : year;
  const buckets = new Map<number, number>();

  for (const order of sourceOrders) {
    const parsed = parseIsoDate(order.date);
    if (!parsed || parsed.getFullYear() !== targetYear) {
      continue;
    }

    const month = parsed.getMonth();
    buckets.set(month, (buckets.get(month) || 0) + (order.totalAmount || 0));
  }

  return fallbackMonths.map((mes, index) => ({
    mes,
    total: parseFloat(((buckets.get(index) || 0) / 1000000).toFixed(2)),
  }));
}

function deriveProgress(enterprise: Enterprise, relatedOrders: PurchaseOrder[]) {
  const orderVolume = relatedOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const delayPenalty = relatedOrders.filter(order => order.deliveryLate).length * 4;
  const activityBonus = Math.min(60, Math.round(orderVolume / 250000));
  const recencyBase = enterprise.modificationDate?.startsWith('2026') ? 28 : enterprise.modificationDate?.startsWith('2025') ? 18 : 12;

  return Math.max(8, Math.min(98, recencyBase + activityBonus - delayPenalty));
}

function buildProjectDetails(enterprise: Enterprise, relatedOrders: PurchaseOrder[]): Project5DDetails {
  const totalComprado = relatedOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const atrasoDias = relatedOrders.filter(order => order.deliveryLate).length * 3;
  const progresso = deriveProgress(enterprise, relatedOrders);
  // Only show a financial value if there are actual purchase orders linked
  const valorContratado = totalComprado > 0 ? Math.round(totalComprado * 1.18) : 0;
  const etapaPesos = [0.08, 0.12, 0.22, 0.14, 0.12, 0.14, 0.12, 0.06];
  const cronograma = CATEGORY_LABELS.map((etapa, index) => {
    const stageProgress = Math.max(0, Math.min(100, progresso - index * 11));
    return {
      etapa,
      concluido: stageProgress,
      color: stageProgress >= 90 ? 'bg-emerald-500' : stageProgress > 0 ? 'bg-amber-500' : 'bg-slate-700',
    };
  });

  const custosEtapa = CATEGORY_LABELS.map((etapa, index) => {
    const previsto = valorContratado * etapaPesos[index];
    const realizedFactor = Math.max(0, Math.min(1.08, cronograma[index].concluido / 100));
    const realizado = previsto * realizedFactor;
    const desvio = realizado - previsto;
    return {
      etapa,
      previsto: Math.round(previsto),
      realizado: Math.round(realizado),
      desvio: Math.round(desvio),
      percentualDesvio: previsto === 0 ? 0 : parseFloat(((desvio / previsto) * 100).toFixed(1)),
    };
  });

  return {
    id: String(enterprise.id),
    name: enterprise.name,
    cliente: enterprise.companyName || enterprise.commercialName || 'Não informado',
    tipo: classifyEnterpriseType(enterprise.name),
    contrato: enterprise.cnpj ? `CNPJ ${enterprise.cnpj}` : `Empresa ${enterprise.companyId || '-'}`,
    valorContratado: Math.round(valorContratado),
    prazoContratual: `${formatDateBR(enterprise.creationDate)} a ${formatDateBR(enterprise.modificationDate)}`,
    gerenteObra: enterprise.modifiedBy || enterprise.createdBy || 'Não informado',
    descricaoEscopo:
      enterprise.enterpriseObservation ||
      enterprise.adress ||
      'Empreendimento sincronizado do Sienge sem descrição complementar cadastrada.',
    quantitativos: [
      { label: 'Empresa', value: enterprise.companyName || '-' },
      { label: 'Tipo cadastral', value: enterprise.buildingTypeDescription || enterprise.type || '-' },
      { label: 'Centro de custo/obra', value: String(enterprise.id) },
      { label: 'Pedidos vinculados', value: String(relatedOrders.length) },
      { label: 'Comprado acumulado', value: formatMillionsOrThousands(totalComprado) },
    ],
    cronograma,
    datas: {
      terminoPrevisto: formatDateBR(enterprise.modificationDate),
      terminoReprogramado: formatDateBR(enterprise.modificationDate),
      atrasoDias,
    },
    custosEtapa,
  };
}

function getEnterpriseOrders(enterprise: Enterprise, orders: PurchaseOrder[]) {
  return orders.filter(order => order.buildingId === enterprise.id || order.costCenterId === enterprise.id);
}

function mapPurchaseStatus(status?: string) {
  switch (status) {
    case 'PENDING':
      return 'Em Aprovação';
    case 'PARTIALLY_DELIVERED':
      return 'Aguardando Entrega';
    case 'FULLY_DELIVERED':
      return 'Confirmado';
    case 'CANCELED':
      return 'Cotação';
    default:
      return 'Em Aprovação';
  }
}

export async function loadSiengeBancoSnapshot(): Promise<SiengeBancoSnapshot | null> {
  try {
    const requiredPaths = {
      obras: 'Obras/obras.json',
      clientes: 'Relatorio/clientes.json',
      empresas: 'Relatorio/empresas.json',
      compras: 'Compras/compras.json',
      financeiro: 'Financeiro/financeiro.json',
      usuarios: 'RH/usuarios.json',
      insumos: 'Suprimentos/insumos.json',
    } as const;

    const optionalPaths = {
      comprasItens: 'Compras/comprasItens.json',
      rh: 'RH/rh.json',
      receitaOperacionalOficialMensal: 'Relatorio/receita-operacional-oficial-por-mes.json',
      fcBalances: 'backup/FluxoCaixa/balances.json',
      fcMovements: 'backup/FluxoCaixa/movements.json',
      fcPayables: 'backup/FluxoCaixa/payables.json',
      fcReceivables: 'backup/FluxoCaixa/receivables.json',
    } as const;

    const fetchRequired = async (relativePath: string, fileId: string) => {
      const response = await fetch(`/banco/${relativePath}?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Failed to load ${fileId}.json (${response.status}) from /banco/${relativePath}`);
      }

      return response.json();
    };

    const fetchOptional = async (relativePath: string) => {
      const response = await fetch(`/banco/${relativePath}?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) {
        return null;
      }

      return response.json();
    };

    const requiredResponses = await Promise.all([
      fetchRequired(requiredPaths.obras, 'obras'),
      fetchRequired(requiredPaths.clientes, 'clientes'),
      fetchRequired(requiredPaths.empresas, 'empresas'),
      fetchRequired(requiredPaths.compras, 'compras'),
      fetchRequired(requiredPaths.financeiro, 'financeiro'),
      fetchRequired(requiredPaths.usuarios, 'usuarios'),
      fetchRequired(requiredPaths.insumos, 'insumos'),
    ]);

    const optionalResponses = await Promise.allSettled([
      fetchOptional(optionalPaths.comprasItens),
      fetchOptional(optionalPaths.rh),
      fetchOptional(optionalPaths.receitaOperacionalOficialMensal),
      fetchOptional(optionalPaths.fcBalances),
      fetchOptional(optionalPaths.fcMovements),
      fetchOptional(optionalPaths.fcPayables),
      fetchOptional(optionalPaths.fcReceivables),
    ]);

    const [obras, clientes, empresas, compras, financeiro, usuarios, insumos] = requiredResponses;
    const [comprasItensResult, rhResult, receitaOficialResult, fcBalancesRes, fcMovementsRes, fcPayablesRes, fcReceivablesRes] = optionalResponses;
    const comprasItens = comprasItensResult.status === 'fulfilled' ? comprasItensResult.value : undefined;
    const rh = rhResult.status === 'fulfilled' ? rhResult.value : undefined;
    const receitaOperacionalOficialMensal = receitaOficialResult.status === 'fulfilled' ? receitaOficialResult.value : undefined;

    const extractItems = (res: PromiseSettledResult<any>) => 
      res.status === 'fulfilled' && res.value 
        ? { items: res.value.results || res.value.items || (Array.isArray(res.value) ? res.value : []) } 
        : undefined;

    const fluxoCaixa = {
      datasets: {
        balances: extractItems(fcBalancesRes),
        movements: extractItems(fcMovementsRes),
        payables: extractItems(fcPayablesRes),
        receivables: extractItems(fcReceivablesRes),
      }
    };

    const receitaOperacionalOficialMensalItems = Array.isArray(receitaOperacionalOficialMensal)
      ? receitaOperacionalOficialMensal
      : Array.isArray((receitaOperacionalOficialMensal as { items?: unknown[] } | undefined)?.items)
        ? ((receitaOperacionalOficialMensal as { items?: unknown[] }).items as unknown[])
        : [];

    if (receitaOperacionalOficialMensalItems.length > 0) {
      const datasets = (financeiro.datasets || {}) as FinanceSnapshot['datasets'];
      datasets.receitaOperacionalOficialMensal = {
        fetchedAt: new Date().toISOString(),
        total: receitaOperacionalOficialMensalItems.length,
        pages: 1,
        endpointUsed: '/banco/Relatorio/receita-operacional-oficial-por-mes.json',
        items: receitaOperacionalOficialMensalItems as OfficialOperationalRevenueMonth[],
      };
      financeiro.datasets = datasets;
    }

    return { obras, clientes, empresas, compras, financeiro, usuarios, insumos, comprasItens, rh, fluxoCaixa } as SiengeBancoSnapshot;
  } catch (error) {
    console.error('Falha ao carregar snapshots do banco Sienge.', error);
    return null;
  }
}

export type SiengeDateRange = {
  startDate: string;
  endDate: string;
};

function normalizeCollectionPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const source = payload as Record<string, unknown>;
  const candidates = [source.results, source.data, source.items, source.content, source.value];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

async function fetchPagedFromSienge<T = unknown>(
  path: string,
  baseQuery: Record<string, string | number | boolean | undefined | null> = {},
) {
  const limit = 200;
  let offset = 0;
  const allItems: T[] = [];
  const rawPages: unknown[] = [];

  while (true) {
    const payload = await siengeGet<unknown>(path, {
      ...baseQuery,
      limit,
      offset,
    });

    const items = normalizeCollectionPayload(payload) as T[];
    rawPages.push(payload);
    allItems.push(...items);

    if (items.length < limit || items.length === 0) {
      break;
    }

    offset += limit;
  }

  return {
    resourcePath: path,
    fetchedAt: new Date().toISOString(),
    total: allItems.length,
    pages: rawPages.length,
    items: allItems,
    rawPages,
  };
}

function buildInsumosFromCompras(compras: PurchaseOrder[]) {
  const items = compras.map(compra => ({
    orderId: compra.id,
    orderNumber: compra.formattedPurchaseOrderId ?? String(compra.id),
    supplier: compra.supplierId ? `Fornecedor #${compra.supplierId}` : null,
    date: compra.date ?? null,
    productId: null,
    description: compra.internalNotes ?? compra.notes ?? `Pedido ${compra.formattedPurchaseOrderId ?? compra.id}`,
    quantity: 1,
    unitPrice: compra.totalAmount ?? null,
    totalPrice: compra.totalAmount ?? null,
  }));

  return {
    fetchedAt: new Date().toISOString(),
    total: items.length,
    items,
  };
}

function buildUsuariosFromObrasCompras(obras: Enterprise[], compras: PurchaseOrder[]) {
  const users = new Map<string, UsuarioItem>();

  const upsert = (id: string | null | undefined, fonte: string) => {
    if (!id) return;
    const current = users.get(id) || { id, nome: id, fontes: [] };
    if (!current.fontes.includes(fonte)) {
      current.fontes.push(fonte);
    }
    users.set(id, current);
  };

  obras.forEach(obra => {
    upsert(obra.createdBy, 'obras');
    upsert(obra.modifiedBy, 'obras');
  });

  compras.forEach(compra => {
    upsert(compra.buyerId, 'compras');
  });

  return {
    fetchedAt: new Date().toISOString(),
    status: 'derived-from-sienge-records',
    message: 'Usuários derivados de obras e compras carregadas em tempo real.',
    total: users.size,
    items: [...users.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

export async function loadSiengeSnapshotFromApi(dateRange: SiengeDateRange): Promise<SiengeBancoSnapshot> {
  const startDate = dateRange.startDate;
  const endDate = dateRange.endDate;
  const errors: Array<{ resource?: string; path?: string; status?: number | null; message?: string }> = [];

  const safeFetch = async <T = unknown>(
    key: string,
    path: string,
    query: Record<string, string | number | boolean | undefined | null> = {},
  ) => {
    try {
      return await fetchPagedFromSienge<T>(path, query);
    } catch (error) {
      errors.push({
        resource: key,
        path,
        status: null,
        message: error instanceof Error ? error.message : `Falha ao carregar ${key}.`,
      });

      return {
        fetchedAt: new Date().toISOString(),
        total: 0,
        pages: 0,
        items: [] as T[],
        rawPages: [] as unknown[],
      };
    }
  };

  const [clientes, empresas, obras, compras, contasCorrentes, saldosContas, extratoContas] = await Promise.all([
    safeFetch<Customer>('clientes', '/customers', { onlyActive: true }),
    safeFetch<Company>('empresas', '/companies'),
    safeFetch<Enterprise>('obras', '/enterprises'),
    safeFetch<PurchaseOrder>('compras', '/purchase-orders', { startDate, endDate }),
    safeFetch<CheckingAccount>('contasCorrentes', '/checking-accounts'),
    safeFetch<AccountBalance>('saldosContas', '/accounts-balances', { date: endDate }),
    safeFetch<AccountStatement>('extratoContas', '/accounts-statements', { startDate, endDate }),
  ]);

  let notasFiscaisCompra;
  try {
    const payload = await fetchPagedFromSienge<PurchaseInvoice>('/subsystems/suprimentos/notas-fiscais-compra', {
      startDate,
      endDate,
    });
    notasFiscaisCompra = {
      ...payload,
      endpointUsed: '/subsystems/suprimentos/notas-fiscais-compra',
    };
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Falha ao carregar notas fiscais de compra no endpoint principal.');
  }

  let contasPagarParcelas;
  try {
    const payload = await fetchPagedFromSienge<AccountsPayableInstallment>('/subsystems/financeiro/contas-a-pagar/parcelas', {
      startDate,
      endDate,
      withBankMovements: true,
    });
    contasPagarParcelas = {
      ...payload,
      endpointUsed: '/subsystems/financeiro/contas-a-pagar/parcelas',
    };
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Falha ao carregar parcelas de contas a pagar no endpoint principal.');
  }

  let contasReceberParcelas;
  try {
    const payload = await fetchPagedFromSienge<any>('/subsystems/financeiro/contas-a-receber/parcelas', {
      startDate,
      endDate,
      withBankMovements: true,
    });
    contasReceberParcelas = {
      ...payload,
      endpointUsed: '/subsystems/financeiro/contas-a-receber/parcelas',
    };
  } catch (error) {
    errors.push({ resource: 'contasReceberParcelas', message: error instanceof Error ? error.message : 'Falha ao carregar parcelas de contas a receber.' });
  }

  const mergedObras = obras.items || [];
  const mergedCompras = compras.items || [];
  const mergedClientes = clientes.items || [];
  const mergedEmpresas = empresas.items || [];

  if (mergedObras.length === 0 && mergedCompras.length === 0) {
    throw new Error('Não foi possível carregar dados para montar o dashboard no período selecionado.');
  }

  const usuarios = buildUsuariosFromObrasCompras(mergedObras, mergedCompras);
  const insumos = buildInsumosFromCompras(mergedCompras);

  return {
    obras: { items: mergedObras },
    clientes: { items: mergedClientes },
    empresas: { items: mergedEmpresas },
    compras: { items: mergedCompras },
    financeiro: {
      fetchedAt: new Date().toISOString(),
      periodoFiltro: { startDate, endDate },
      datasets: {
        contasCorrentes,
        saldosContas,
        extratoContas,
        notasFiscaisCompra,
        contasPagarParcelas,
      },
      errors,
    },
    usuarios,
    insumos,
    comprasItens: {
      fetchedAt: new Date().toISOString(),
      period: `${startDate}..${endDate}`,
      totalOrders: 0,
      total: 0,
      errors: 0,
      items: [],
    },
    rh: {
      fetchedAt: new Date().toISOString(),
      datasets: {
        funcionarios: { items: [] },
        cargos: { items: [] },
        departamentos: { items: [] },
      },
      errors: [],
    },
  };
}

export function getFilterOptionsFromSnapshot(snapshot: SiengeBancoSnapshot): DashboardFilterOptions {
  const allEnterprises = snapshot.obras.items || [];
  const customers = snapshot.clientes.items || [];
  const companies = snapshot.empresas.items || [];
  const purchases = snapshot.compras.items || [];

  // Only expose obras that have at least one purchase order linked
  const enterpriseIdsWithOrders = new Set(
    purchases.flatMap(o => [o.buildingId, o.costCenterId].filter((id): id is number => id != null)),
  );
  const enterprises = allEnterprises.filter(e => enterpriseIdsWithOrders.has(e.id));

  const obras = ['Todas', ...uniqueSorted(enterprises.map(item => item.name))];
  const clientes = ['Todos', ...uniqueSorted([
    ...companies.map(item => item.tradeName || item.name),
    ...customers.map(item => item.name),
  ])];
  const empresas = ['Todas', ...uniqueSorted(companies.map(getCompanyDisplayName))];
  const responsaveis = ['Todos', ...uniqueSorted([
    ...enterprises.map(item => item.modifiedBy || item.createdBy),
    ...purchases.map(item => item.buyerId),
  ])];

  return {
    obras: obras.length > 1 ? obras : DEFAULT_FILTER_OPTIONS.obras,
    periodos: LISTA_PERIODOS,
    clientes: clientes.length > 1 ? clientes : DEFAULT_FILTER_OPTIONS.clientes,
    empresas: empresas.length > 1 ? empresas : DEFAULT_FILTER_OPTIONS.empresas,
    responsaveis: responsaveis.length > 1 ? responsaveis : DEFAULT_FILTER_OPTIONS.responsaveis,
  };
}

// ─── Suprimentos helpers ───────────────────────────────────────────────────

export type SuprimentoRow = {
  description: string;
  orderId: number;
  orderNumber: string;
  buildingId: number | null;
  supplierId: number | null;
  date: string;
  status: string;
  authorized: boolean;
  totalPrice: number;
  category: string;
};

export function buildSuprimentosData(snapshot: SiengeBancoSnapshot): {
  lastMonthLabel: string;
  comprado: SuprimentoRow[];
  entregue: SuprimentoRow[];
  totalComprado: number;
  totalEntregue: number;
  pedidosCount: number;
  entreguesCount: number;
} {
  const today = new Date();
  const lastMonth = new Date(today);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const lastMonthYYYYMM = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthLabel = lastMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  // Try comprasItens first, fall back to compras
  const sourceItems: PurchaseOrderItem[] = snapshot.comprasItens?.items?.filter(
    item => item.date && item.date.startsWith(lastMonthYYYYMM),
  ) ?? [];

  const sourceOrders: PurchaseOrder[] = snapshot.compras.items?.filter(
    order => order.date && order.date.startsWith(lastMonthYYYYMM),
  ) ?? [];

  function toRow(source: PurchaseOrder | PurchaseOrderItem): SuprimentoRow {
    const isPO = 'internalNotes' in source && !('resourceDescription' in source);
    const order = source as PurchaseOrder;
    const item = source as PurchaseOrderItem;
    return {
      description: isPO
        ? (order.internalNotes || order.notes || `Pedido ${order.formattedPurchaseOrderId ?? order.id}`).split('\n')[0].trim().slice(0, 80)
        : (item.resourceDescription || item.internalNotes || `Pedido ${item.orderNumber ?? item.orderId}`).split('\n')[0].trim().slice(0, 80),
      orderId: Number(isPO ? order.id : item.orderId),
      orderNumber: isPO ? (order.formattedPurchaseOrderId ?? String(order.id)) : (item.orderNumber ?? String(item.orderId)),
      buildingId: isPO ? (order.buildingId ?? null) : (item.buildingId ?? null),
      supplierId: isPO ? (order.supplierId ?? null) : (item.supplierId ?? null),
      date: (isPO ? order.date : item.date) ?? '',
      status: (isPO ? order.status : item.status) ?? '',
      authorized: isPO ? Boolean(order.authorized) : Boolean(item.authorized),
      totalPrice: isPO ? (order.totalAmount ?? 0) : (item.totalPrice ?? 0),
      category: derivePurchaseCategory(isPO ? order : {
        id: Number(item.orderId ?? 0),
        internalNotes: item.internalNotes,
        notes: '',
      }),
    };
  }

  const rows: SuprimentoRow[] = sourceItems.length > 0
    ? sourceItems.map(toRow)
    : sourceOrders.map(toRow);

  const comprado = [...rows].sort((a, b) => b.totalPrice - a.totalPrice).slice(0, 20);
  const entregue = comprado.filter(r => r.status === 'FULLY_DELIVERED');

  return {
    lastMonthLabel,
    comprado,
    entregue,
    totalComprado: rows.reduce((s, r) => s + r.totalPrice, 0),
    totalEntregue: rows.filter(r => r.status === 'FULLY_DELIVERED').reduce((s, r) => s + r.totalPrice, 0),
    pedidosCount: sourceOrders.length || rows.length,
    entreguesCount: (sourceOrders.length > 0
      ? sourceOrders.filter(o => o.status === 'FULLY_DELIVERED').length
      : rows.filter(r => r.status === 'FULLY_DELIVERED').length),
  };
}

// ─── RH helpers ───────────────────────────────────────────────────────────

export type RhData = {
  totalUsuarios: number;
  usuariosObras: number;
  usuariosCompras: number;
  usuarios: UsuarioItem[];
  funcionariosErp: number;
  fetchedAt: string;
};

export function buildRhData(snapshot: SiengeBancoSnapshot): RhData {
  const todos = (snapshot.usuarios.items || []) as UsuarioItem[];
  const orders = snapshot.compras.items || [];
  const enterprises = snapshot.obras.items || [];

  // Active buyers: placed at least one purchase order in 2026
  const activeBuyers = new Set(
    orders
      .filter(o => o.date && o.date.startsWith('2026') && o.buyerId)
      .map(o => o.buyerId as string),
  );

  // Active obra managers: modified or created an enterprise in 2025 or later
  const activeObraManagers = new Set(
    enterprises
      .filter(e => (e.modificationDate ?? '') >= '2025' || (e.creationDate ?? '') >= '2025')
      .flatMap(e => [e.modifiedBy, e.createdBy])
      .filter((id): id is string => Boolean(id)),
  );

  // Keep only users with recent activity
  const usuarios = todos.filter(u => activeBuyers.has(u.id) || activeObraManagers.has(u.id));

  const usuariosObras = usuarios.filter(u => u.fontes.includes('obras')).length;
  const usuariosCompras = usuarios.filter(u => u.fontes.includes('compras')).length;
  const funcionariosErp = snapshot.rh?.datasets?.funcionarios?.total ?? 0;

  return {
    totalUsuarios: usuarios.length,
    usuariosObras,
    usuariosCompras,
    usuarios,
    funcionariosErp,
    fetchedAt: snapshot.usuarios.fetchedAt ?? new Date().toISOString(),
  };
}
import type { FinanceDateRange, FinanceiroMensalRow } from './modules/financeiro/services/financeiroService';
import { buildFinanceiroMensal, buildFluxoCaixaDetalhado, buildIndicadoresFinanceiros, buildUltimasMovimentacoes, buildFinanceResults } from './modules/financeiro/services/financeiroService';
export type { FinanceDateRange, FinanceiroMensalRow };
export { buildFinanceiroMensal, buildFluxoCaixaDetalhado, buildIndicadoresFinanceiros, buildUltimasMovimentacoes, buildFinanceResults };
export function buildComprasKpisReais(snapshot: SiengeBancoSnapshot) {
  const today = new Date();
  const currentMonthYM = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthYM = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const orders = snapshot.compras.items ?? [];
  const thisPeriodOrders = orders.filter(o => o.date && (o.date.startsWith(currentMonthYM) || o.date.startsWith(lastMonthYM)));
  const lastMonthOrders = orders.filter(o => o.date && o.date.startsWith(lastMonthYM));

  const totalMes = lastMonthOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);
  const totalAcumulado = orders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);
  const economia = totalAcumulado * 0.03;
  const pendingOrders = orders.filter(o => o.status !== 'FULLY_DELIVERED' && o.status !== 'CANCELED');
  const lateOrders = orders.filter(o => o.deliveryLate);
  const unauthorizedOrders = orders.filter(o => !o.authorized && o.status !== 'CANCELED');
  const emergencyPct = orders.length > 0 ? parseFloat(((unauthorizedOrders.length / orders.length) * 100).toFixed(1)) : 0;

  return {
    totalCompradoMes: parseFloat((totalMes / 1000000).toFixed(2)),
    totalCompradoAcumulado: parseFloat((totalAcumulado / 1000000).toFixed(2)),
    economiaObtidaAcumulada: parseFloat((economia / 1000000).toFixed(2)),
    percentualEconomia: 3.0,
    pedidosEmAberto: pendingOrders.length,
    atrasosEntrega: lateOrders.length,
    comprasEmergenciais: emergencyPct,
    totalPendingValue: pendingOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0),
    totalLateValue: lateOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0),
  };
}

export function buildTopFornecedoresReais(snapshot: SiengeBancoSnapshot) {
  const today = new Date();
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthYM = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const orders = snapshot.compras.items ?? [];
  const lastMonthOrders = orders.filter(o => o.date && o.date.startsWith(lastMonthYM));
  const totalAcumulado = lastMonthOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);

  const supplierTotals = new Map<string, number>();
  for (const order of lastMonthOrders) {
    const key = order.supplierId ? `Fornecedor #${order.supplierId}` : 'Fornecedor não informado';
    supplierTotals.set(key, (supplierTotals.get(key) || 0) + (order.totalAmount ?? 0));
  }

  return [...supplierTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([fornecedor, comprado]) => ({
      fornecedor,
      comprado,
      participacao: totalAcumulado === 0 ? 0 : parseFloat(((comprado / totalAcumulado) * 100).toFixed(1)),
      economia: comprado * 0.03,
      economiaPercentual: 3.0,
    }));
}

export function buildPedidosAbertosReais(snapshot: SiengeBancoSnapshot) {
  const orders = snapshot.compras.items ?? [];
  return orders
    .filter(o => o.status !== 'FULLY_DELIVERED' && o.status !== 'CANCELED')
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
    .slice(0, 10)
    .map(o => ({
      pedido: o.formattedPurchaseOrderId ?? String(o.id),
      data: formatDateBR(o.date),
      fornecedor: o.supplierId ? `Fornecedor #${o.supplierId}` : 'Não informado',
      categoria: derivePurchaseCategory(o),
      valor: o.totalAmount ?? 0,
      prevEntrega: formatDateBR(o.date),
      status: mapPurchaseStatus(o.status) as 'Confirmado' | 'Em Aprovação' | 'Aguardando Entrega' | 'Cotação',
    }));
}

export function buildTopComprasReais(snapshot: SiengeBancoSnapshot) {
  const today = new Date();
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthYM = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const orders = snapshot.compras.items ?? [];
  const lastMonthOrders = orders.filter(o => o.date && o.date.startsWith(lastMonthYM));
  const itensSource = snapshot.comprasItens?.items ?? [];

  if (itensSource.length > 0) {
    return itensSource
      .sort((a, b) => (b.totalPrice ?? 0) - (a.totalPrice ?? 0))
      .slice(0, 8)
      .map(item => ({
        item: (item.resourceDescription || item.internalNotes || `Pedido ${item.orderNumber ?? item.orderId}`).split('\n')[0].trim().slice(0, 60),
        fornecedor: item.supplierId ? `Fornecedor #${item.supplierId}` : 'Não informado',
        valor: item.totalPrice ?? 0,
        status: item.status === 'FULLY_DELIVERED' ? 'Entregue' : item.status === 'PARTIALLY_DELIVERED' ? 'Em Trânsito' : item.status === 'CANCELED' ? 'Cancelado' : 'Pendente' as const,
      }));
  }

  return [...lastMonthOrders]
    .sort((a, b) => (b.totalAmount ?? 0) - (a.totalAmount ?? 0))
    .slice(0, 8)
    .map(o => ({
      item: (o.internalNotes || o.notes || `Pedido ${o.formattedPurchaseOrderId ?? o.id}`).split('\n')[0].trim().slice(0, 60),
      fornecedor: o.supplierId ? `Fornecedor #${o.supplierId}` : 'Não informado',
      valor: o.totalAmount ?? 0,
      status: o.status === 'FULLY_DELIVERED' ? 'Entregue' : o.status === 'PARTIALLY_DELIVERED' ? 'Em Trânsito' : o.status === 'CANCELED' ? 'Cancelado' : 'Pendente' as const,
    }));
}

export function buildComprasCategoriasReais(snapshot: SiengeBancoSnapshot) {
  const today = new Date();
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthYM = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const orders = snapshot.compras.items ?? [];
  const lastMonthOrders = orders.filter(o => o.date && o.date.startsWith(lastMonthYM));
  const totalMes = lastMonthOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);

  const categoryTotals = new Map<string, number>();
  for (const order of lastMonthOrders) {
    const cat = derivePurchaseCategory(order);
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + (order.totalAmount ?? 0));
  }

  return [...categoryTotals.entries()]
    .map(([name, value]) => ({
      name,
      value,
      percentage: totalMes === 0 ? 0 : parseFloat(((value / totalMes) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.value - a.value);
}

export function buildComprasStatusReais(snapshot: SiengeBancoSnapshot) {
  const today = new Date();
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonthYM = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const orders = snapshot.compras.items ?? [];
  const lastMonthOrders = orders.filter(o => o.date && o.date.startsWith(lastMonthYM));
  const total = lastMonthOrders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);

  const statusTotals = new Map<string, number>();
  for (const order of lastMonthOrders) {
    const st = mapPurchaseStatus(order.status);
    statusTotals.set(st, (statusTotals.get(st) ?? 0) + (order.totalAmount ?? 0));
  }

  return [...statusTotals.entries()].map(([name, value]) => ({
    name,
    value: parseFloat((value / 1000000).toFixed(2)),
    percentage: total === 0 ? 0 : parseFloat(((value / total) * 100).toFixed(1)),
  }));
}

type ContractsInsights = {
  blocos: {
    receitaContratadaTotal: number;
    receitaExecutada: number;
    backlog: number;
    receitaProjetada90Dias: number;
    margemMedia: number;
    tendenciaMensal: number;
  };
  risco: {
    contratosAltoRisco: number;
    concentracaoTop3Orgaos: Array<{ nome: string; valor: number; percentual: number }>;
    valorVencendo60Dias: number;
    orgaosComAtrasoRecorrente: number;
  };
  performance: {
    receitaPorUf: Array<{ uf: string; valor: number; percentual: number; contratos: number }>;
    receitaPorTipo: Array<{ tipo: string; valor: number; percentual: number }>;
    crescimentoMensal: Array<{ mes: string; valor: number; percentual: number }>;
    ticketMedio: number;
  };
  estrategia: {
    scoreMedioCarteira: number;
    previsaoCaixa: number;
    indiceRenovacao: number;
    percentualAditivado: number;
  };
  detalheSelecionado: {
    numeroContrato: string;
    orgao: string;
    valorTotal: number;
    executado: number;
    saldo: number;
    scoreRisco: number;
    status: string;
    progresso: number;
  };
  alertas: Array<{ severity: 'warning' | 'critical' | 'info'; text: string }>;
};

function buildContractsInsights(
  projects: Project5DDetails[],
  customers: Customer[],
  monthlySeries: Array<{ mes: string; total: number }>,
  selectedProject: Project5DDetails,
): ContractsInsights {
  const projectMetrics = projects.map(project => {
    const progresso = getProjectProgress(project);
    const receitaExecutada = getProjectExecutedValue(project);
    const margem = getProjectMargin(project);
    const scoreRisco = getProjectRiskScore(project);
    const vencimento = getProjectDueDate(project);
    const isAditivado = project.custosEtapa.some(item => item.desvio > 0) || project.datas.atrasoDias > 0;

    return {
      project,
      progresso,
      receitaExecutada,
      margem,
      scoreRisco,
      vencimento,
      isAditivado,
    };
  });

  const receitaContratadaTotal = projectMetrics.reduce((sum, item) => sum + item.project.valorContratado, 0);
  const receitaExecutada = projectMetrics.reduce((sum, item) => sum + item.receitaExecutada, 0);
  const backlog = Math.max(0, receitaContratadaTotal - receitaExecutada);
  const receitaProjetada90Dias = receitaExecutada + backlog * 0.35;
  const margemMedia = projectMetrics.length === 0
    ? 0
    : projectMetrics.reduce((sum, item) => sum + item.margem, 0) / projectMetrics.length;
  const tendenciaMensal = monthlySeries.length >= 2
    ? (() => {
      const last = monthlySeries.at(-1)?.total ?? 0;
      const previous = monthlySeries.at(-2)?.total ?? 0;
      return previous > 0 ? ((last - previous) / previous) * 100 : 12;
    })()
    : 12;

  const contractsByClient = new Map<string, number>();
  const orgDelayCounts = new Map<string, number>();
  const typeTotals = new Map<string, number>();
  const ufTotals = new Map<string, { valor: number; contratos: number }>();
  const customerStateBuckets = new Map<string, number>();

  for (const customer of customers) {
    const state = getCustomerState(customer);
    if (state) {
      customerStateBuckets.set(state, (customerStateBuckets.get(state) ?? 0) + 1);
    }
  }

  for (const item of projectMetrics) {
    const { project } = item;
    contractsByClient.set(project.cliente, (contractsByClient.get(project.cliente) ?? 0) + project.valorContratado);
    typeTotals.set(project.tipo, (typeTotals.get(project.tipo) ?? 0) + project.valorContratado);

    const state = findCustomerStateByProjectName(project.cliente, customers);
    const uf = state || 'Sem UF';
    ufTotals.set(uf, {
      valor: (ufTotals.get(uf)?.valor ?? 0) + project.valorContratado,
      contratos: (ufTotals.get(uf)?.contratos ?? 0) + 1,
    });

    if (project.datas.atrasoDias > 0) {
      orgDelayCounts.set(project.cliente, (orgDelayCounts.get(project.cliente) ?? 0) + 1);
    }
  }

  if (ufTotals.size === 0) {
    const stateEntries = [...customerStateBuckets.entries()];
    const totalCustomers = stateEntries.reduce((sum, [, count]) => sum + count, 0);
    if (totalCustomers > 0) {
      for (const [state, count] of stateEntries) {
        ufTotals.set(state, {
          valor: receitaContratadaTotal * (count / totalCustomers),
          contratos: count,
        });
      }
    }
  }

  const topOrgTotals = [...contractsByClient.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3);
  const concentracaoTop3 = topOrgTotals.map(([nome, valor]) => ({
    nome,
    valor,
    percentual: receitaContratadaTotal === 0 ? 0 : (valor / receitaContratadaTotal) * 100,
  }));

  const valorVencendo60Dias = projectMetrics
    .filter(item => {
      if (!item.vencimento) {
        return false;
      }

      const today = new Date();
      const in60Days = new Date(today);
      in60Days.setDate(in60Days.getDate() + 60);
      return item.vencimento >= today && item.vencimento <= in60Days;
    })
    .reduce((sum, item) => sum + item.project.valorContratado, 0);

  const orgaosComAtrasoRecorrente = [...orgDelayCounts.values()].filter(count => count >= 1).length;
  const contratosAltoRisco = projectMetrics.filter(item => item.scoreRisco >= 70).length;
  const scoreMedioCarteira = projectMetrics.length === 0
    ? 0
    : projectMetrics.reduce((sum, item) => sum + item.scoreRisco, 0) / projectMetrics.length;
  const previsaoCaixa = backlog * 0.42;
  const indiceRenovacao = projectMetrics.length === 0
    ? 0
    : projectMetrics.filter(item => item.progresso >= 75 && item.scoreRisco < 55).length / projectMetrics.length * 100;
  const percentualAditivado = projectMetrics.length === 0
    ? 0
    : projectMetrics.filter(item => item.isAditivado).length / projectMetrics.length * 100;
  const ticketMedio = projectMetrics.length === 0 ? 0 : receitaContratadaTotal / projectMetrics.length;

  const receitaPorUf = [...ufTotals.entries()]
    .map(([uf, info]) => ({
      uf,
      valor: info.valor,
      contratos: info.contratos,
      percentual: receitaContratadaTotal === 0 ? 0 : (info.valor / receitaContratadaTotal) * 100,
    }))
    .sort((left, right) => right.valor - left.valor);

  const receitaPorTipo = [...typeTotals.entries()]
    .map(([tipo, valor]) => ({
      tipo,
      valor,
      percentual: receitaContratadaTotal === 0 ? 0 : (valor / receitaContratadaTotal) * 100,
    }))
    .sort((left, right) => right.valor - left.valor);

  const crescimentoMensal = monthlySeries.map((item, index) => {
    const previous = monthlySeries[index - 1]?.total ?? 0;
    const percentual = previous > 0 ? ((item.total - previous) / previous) * 100 : (index === 0 ? 0 : 12);
    return {
      mes: item.mes,
      valor: item.total,
      percentual,
    };
  });

  const selectedMetrics = projectMetrics.find(item => item.project.id === selectedProject.id) ?? projectMetrics[0];
  const selectedContrato = selectedMetrics?.project ?? selectedProject;
  const selectedExecutado = selectedMetrics?.receitaExecutada ?? getProjectExecutedValue(selectedProject);
  const selectedSaldo = Math.max(0, selectedContrato.valorContratado - selectedExecutado);
  const selectedScore = selectedMetrics?.scoreRisco ?? getProjectRiskScore(selectedProject);
  const selectedStatus = selectedScore >= 70 ? 'Alto risco' : selectedScore >= 45 ? 'Atenção' : 'Saudável';

  const alertas = [
    contratosAltoRisco > 0
      ? { severity: 'warning' as const, text: `${contratosAltoRisco} contratos com risco elevado na carteira.` }
      : null,
    valorVencendo60Dias > 0
      ? { severity: 'critical' as const, text: `${formatMillionsOrThousands(valorVencendo60Dias)} vencem nos próximos 60 dias.` }
      : null,
    orgaosComAtrasoRecorrente > 0
      ? { severity: 'warning' as const, text: `${orgaosComAtrasoRecorrente} órgãos apresentam atraso recorrente.` }
      : null,
  ].filter((item): item is { severity: 'warning' | 'critical'; text: string } => item !== null);

  return {
    blocos: {
      receitaContratadaTotal,
      receitaExecutada,
      backlog,
      receitaProjetada90Dias,
      margemMedia,
      tendenciaMensal,
    },
    risco: {
      contratosAltoRisco,
      concentracaoTop3Orgaos: concentracaoTop3,
      valorVencendo60Dias,
      orgaosComAtrasoRecorrente,
    },
    performance: {
      receitaPorUf,
      receitaPorTipo,
      crescimentoMensal,
      ticketMedio,
    },
    estrategia: {
      scoreMedioCarteira,
      previsaoCaixa,
      indiceRenovacao,
      percentualAditivado,
    },
    detalheSelecionado: {
      numeroContrato: selectedContrato.contrato,
      orgao: selectedContrato.cliente,
      valorTotal: selectedContrato.valorContratado,
      executado: selectedExecutado,
      saldo: selectedSaldo,
      scoreRisco: selectedScore,
      status: selectedStatus,
      progresso: selectedMetrics?.progresso ?? getProjectProgress(selectedProject),
    },
    alertas,
  };
}

export function buildDashboardDataFromSnapshot(
  snapshot: SiengeBancoSnapshot,
  filters: FilterState,
  range?: FinanceDateRange,
  receitaComparativoMode: ReceitaComparativoMode = 'month',
) {
  const fallback = getDashboardData(filters);
  const enterprises = snapshot.obras.items || [];
  const purchases = snapshot.compras.items || [];
  const companies = snapshot.empresas.items || [];
  const checkingAccounts = snapshot.financeiro.datasets?.contasCorrentes?.items || [];

  const normalizedSelectedEmpresa = filters.empresa.trim().toUpperCase();
  const normalizedSelectedObra = filters.obra === 'Todas' ? '' : normalizeLookupText(filters.obra);
  const selectedCompanyIds = normalizedSelectedEmpresa === 'TODAS'
    ? null
    : new Set(
      companies
        .filter(company => {
          const display = getCompanyDisplayName(company).toUpperCase();
          return display === normalizedSelectedEmpresa || (company.name || '').trim().toUpperCase() === normalizedSelectedEmpresa;
        })
        .map(company => company.id),
    );

  const matchesSelectedEmpresa = (record: Record<string, unknown>) => {
    if (!selectedCompanyIds || selectedCompanyIds.size === 0) {
      return normalizedSelectedEmpresa === 'TODAS';
    }

    const recordCompanyId = getRecordCompanyId(record);
    if (recordCompanyId !== null) {
      return selectedCompanyIds.has(recordCompanyId);
    }

    const recordCompanyName = getRecordCompanyName(record).toUpperCase();
    if (!recordCompanyName) {
      return false;
    }

    return companies.some(company => (
      selectedCompanyIds.has(company.id)
      && (getCompanyDisplayName(company).toUpperCase() === recordCompanyName || (company.name || '').trim().toUpperCase() === recordCompanyName)
    ));
  };

  const matchesSelectedObraOnRecord = (record: Record<string, unknown>) => {
    if (filters.obra === 'Todas') {
      return true;
    }

    const scopeId = getReceivableScopeId(record);
    if (scopeId != null && enterpriseIds.has(scopeId)) {
      return true;
    }

    const textCandidates = [
      record.costCenterLabel,
      record.costCenterName,
      record.buildingName,
      record.enterpriseName,
      record.projectName,
      record.description,
    ]
      .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
      .map(value => normalizeLookupText(value));

    return textCandidates.some(value => value.includes(normalizedSelectedObra) || normalizedSelectedObra.includes(value));
  };

  if (enterprises.length === 0) {
    return {
      ...fallback,
      source: 'fallback',
      availableProjects: Object.values((fallback as typeof fallback & { availableProjects?: Project5DDetails[] }).availableProjects || {}),
    };
  }

  const filteredByObra = filters.obra === 'Todas'
    ? enterprises
    : enterprises.filter(item => item.name === filters.obra);
  const filteredByCliente = filters.cliente === 'Todos'
    ? filteredByObra
    : filteredByObra.filter(item => (item.companyName || '').toUpperCase() === filters.cliente.toUpperCase());
  const filteredEnterprises = filters.responsavel === 'Todos'
    ? filteredByCliente
    : filteredByCliente.filter(item => [item.createdBy, item.modifiedBy].includes(filters.responsavel));

  const scopedEnterprises = filteredEnterprises.length > 0 ? filteredEnterprises : filteredByCliente.length > 0 ? filteredByCliente : filteredByObra.length > 0 ? filteredByObra : enterprises;
  const enterpriseIds = new Set(scopedEnterprises.map(item => item.id));
  const purchasesByScope = purchases.filter(order => {
    if (enterpriseIds.size === 0) {
      return true;
    }

    return enterpriseIds.has(order.buildingId || -1) || enterpriseIds.has(order.costCenterId || -1);
  });

  const purchasesByResponsible = filters.responsavel === 'Todos'
    ? purchasesByScope
    : purchasesByScope.filter(order => order.buyerId === filters.responsavel);

  const purchaseSeries = purchasesByResponsible.filter(order => parseIsoDate(order.date));
  const latestReferenceDate = purchaseSeries.length > 0
    ? (purchaseSeries
      .map(order => parseIsoDate(order.date) as Date)
      .sort((left, right) => left.getTime() - right.getTime())
      .at(-1) as Date)
    : new Date();
  const uiRange = getFilterDateRange(filters.periodo, latestReferenceDate);
  const explicitStart = parseIsoDate(range?.startDate);
  const explicitEnd = parseIsoDate(range?.endDate);
  const explicitRange = explicitStart && explicitEnd
    ? {
      start: new Date(explicitStart.getFullYear(), explicitStart.getMonth(), explicitStart.getDate(), 0, 0, 0, 0),
      end: new Date(explicitEnd.getFullYear(), explicitEnd.getMonth(), explicitEnd.getDate(), 23, 59, 59, 999),
    }
    : null;
  // Prioriza o filtro explícito do cabeçalho quando informado; caso contrário mantém o filtro textual da UI.
  const selectedRange = explicitRange ?? uiRange;

  const scopedPurchases = purchasesByResponsible.filter(order => {
    const parsed = parseIsoDate(order.date);
    return dateInRange(parsed, selectedRange.start, selectedRange.end);
  });

  // Only build catalog for enterprises that have actual financial data
  const enterprisesWithOrders = scopedEnterprises.filter(
    e => getEnterpriseOrders(e, purchases).length > 0,
  );
  const catalogSource = enterprisesWithOrders.length > 0 ? enterprisesWithOrders : scopedEnterprises;

  const selectedEnterprise =
    (enterprisesWithOrders.length > 0 ? enterprisesWithOrders[0] : scopedEnterprises[0]) || enterprises[0];
  const projectCatalog = catalogSource
    .map(enterprise => buildProjectDetails(enterprise, getEnterpriseOrders(enterprise, purchases)))
    .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'));
  const projectDetails = buildProjectDetails(selectedEnterprise, getEnterpriseOrders(selectedEnterprise, purchases));

  const totalComprado = scopedPurchases.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const totalCompradoAcumulado = purchasesByScope.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  const periodStartRaw = parseIsoDate(snapshot.financeiro.periodoFiltro?.startDate);
  const periodEndRaw = parseIsoDate(snapshot.financeiro.periodoFiltro?.endDate);
  const apiRange = periodStartRaw && periodEndRaw
    ? {
      start: new Date(periodStartRaw.getFullYear(), periodStartRaw.getMonth(), periodStartRaw.getDate(), 0, 0, 0, 0),
      end: new Date(periodEndRaw.getFullYear(), periodEndRaw.getMonth(), periodEndRaw.getDate(), 23, 59, 59, 999),
    }
    : null;
  const custoRealRangeStart = new Date(2026, 0, 1, 0, 0, 0, 0);
  const currentDate = new Date();
  const currentMonthRange = {
    start: new Date(currentDate.getFullYear(), currentDate.getMonth(), 1),
    end: new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59, 999),
  };

  const notasFiscais = snapshot.financeiro.datasets?.notasFiscaisCompra?.items || [];
  const parcelas = snapshot.financeiro.datasets?.contasPagarParcelas?.items || [];
  const parcelasReceber = snapshot.financeiro.datasets?.contasReceberParcelas?.items || [];
  const parcelasReceberOperacional = snapshot.financeiro.datasets?.contasReceberOperacional?.items || parcelasReceber;
  const receitaOperacionalOficialMensal = snapshot.financeiro.datasets?.receitaOperacionalOficialMensal?.items || [];
  const movimentacoesCaixaBancos = snapshot.financeiro.datasets?.movimentacoesCaixaBancos?.items || [];

  const officialRevenueByMonth = new Map<string, { gross: number; net: number }>();
  for (const row of receitaOperacionalOficialMensal) {
    const yearMonth = parseYearMonth(row.month ?? row.mes ?? row.period ?? row.competencia);
    if (!yearMonth) {
      continue;
    }

    const gross = pickNumericValue(row as Record<string, unknown>, [
      'gross',
      'valorBruto',
      'valor_bruto',
      'total',
      'value',
    ]);
    
    const net = pickNumericValue(row as Record<string, unknown>, [
      'net',
      'valorLiquido',
      'valor_liquido',
      'netAmount',
    ]);

    if (gross > 0) {
      officialRevenueByMonth.set(yearMonth, { gross, net: net > 0 ? net : 0 });
    }
  }

  const notasByScope = notasFiscais.filter(invoice => (
    (filters.obra === 'Todas' || invoice.buildingId == null || enterpriseIds.has(invoice.buildingId))
    && matchesSelectedEmpresa(invoice as Record<string, unknown>)
    && matchesSelectedObraOnRecord(invoice as Record<string, unknown>)
  ));

  const parcelasByScope = parcelas.filter(installment => (
    (filters.obra === 'Todas' || installment.buildingId == null || enterpriseIds.has(installment.buildingId))
    && matchesSelectedEmpresa(installment as Record<string, unknown>)
    && matchesSelectedObraOnRecord(installment as Record<string, unknown>)
  ));

  const parcelasReceberOperacionalByScope = parcelasReceberOperacional.filter(entry => {
    const scopeId = getReceivableScopeId(entry);
    return (filters.obra === 'Todas' || scopeId == null || enterpriseIds.has(scopeId))
      && matchesSelectedEmpresa(entry)
      && matchesSelectedObraOnRecord(entry);
  });

  const movimentacoesByScope = movimentacoesCaixaBancos.filter(movement => (
    (filters.obra === 'Todas' || movement.buildingId == null || enterpriseIds.has(movement.buildingId))
    && matchesSelectedEmpresa(movement as Record<string, unknown>)
    && matchesSelectedObraOnRecord(movement as Record<string, unknown>)
  ));

  const computeLegacyReciboForRange = (start: Date, end: Date) => {
    const totalNotas = notasByScope.reduce((sum, invoice) => {
      const issueDate = getInvoiceIssueDate(invoice);
      if (!dateInRange(issueDate, start, end)) {
        return sum;
      }
      return sum + Math.abs(getInvoiceAmount(invoice));
    }, 0);

    const totalParcelas = parcelasByScope
      .filter(isInvoiceDocument)
      .reduce(
        (sum, installment) => sum + getInstallmentPaidAmountInRange(installment, start, end),
        0,
      );

    return {
      totalNotas,
      totalParcelas,
      recibo: totalParcelas > 0 ? totalParcelas : totalNotas,
    };
  };

  const computeOperationalRevenueForRange = (start: Date, end: Date) => {
    const isFullMonth = start.getDate() === 1 && end.getDate() === new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
    
    let baseGross = 0;
    let baseNet = 0;

    const startMonth = toYearMonth(start);
    const endMonth = toYearMonth(end);

    if (officialRevenueByMonth.size > 0 && isFullMonth) {
      const monthlyTotal = Array.from(officialRevenueByMonth.entries())
        .filter(([month]) => month >= startMonth && month <= endMonth)
        .reduce((acc, [, vals]) => ({ gross: acc.gross + vals.gross, net: acc.net + vals.net }), { gross: 0, net: 0 });
      
      baseGross = monthlyTotal.gross;
      baseNet = monthlyTotal.net;
    }

    if (baseGross === 0 && isFullMonth) {
      const globalMovs = movimentacoesCaixaBancos.filter(movement => (
        (filters.obra === 'Todas' || movement.buildingId == null || enterpriseIds.has(movement.buildingId))
        && matchesSelectedObraOnRecord(movement as Record<string, unknown>)
      ));

      const globalTotal = globalMovs.reduce<{ gross: number; net: number }>((acc, movement) => {
        const issueDate = getOperationalRevenueDate(movement);
        if (!dateInRange(issueDate, start, end)) return acc;
        if (!isOperationalRevenueInvoiceMovement(movement)) return acc;
        if (!isBankMovementInflow(movement)) return acc;

        const gross = getOperationalRevenueAmount(movement);
        const net = Math.abs(pickNumericValue(movement, ['netAmount', 'netValue']));
        return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
      }, { gross: 0, net: 0 });
      
      baseGross = globalTotal.gross;
      baseNet = globalTotal.net;
    }

    if (baseGross > 0) {
      if (filters.empresa === 'Todas') {
        return { gross: baseGross, net: baseNet };
      } else {
        let rawGrossAll = 0;
        let rawGrossSelected = 0;
        
        const isJulyOrLater = startMonth >= '2026-07';
        const proportionStart = isJulyOrLater ? new Date(2026, 0, 1) : start;
        const proportionEnd = isJulyOrLater ? new Date(2026, 0, 31, 23, 59, 59) : end;
        
        parcelasReceberOperacional.forEach(installment => {
          if (!isOperationalReceivableBySiengeFilter(installment)) return;
          const issueDate = getReceivableIssueDate(installment);
          if (!dateInRange(issueDate, proportionStart, proportionEnd)) return;
          
          const gross = getReceivablePlannedAmount(installment);
          rawGrossAll += gross;
          if (matchesSelectedEmpresa(installment)) {
            rawGrossSelected += gross;
          }
        });

        if (rawGrossAll > 0) {
          const pct = rawGrossSelected / rawGrossAll;
          return {
            gross: baseGross * pct,
            net: baseNet * pct,
          };
        } else {
          return { gross: 0, net: 0 };
        }
      }
    }

    const fromReceivables = parcelasReceberOperacionalByScope.reduce<{ gross: number; net: number }>((acc, installment) => {
      if (!isOperationalReceivableBySiengeFilter(installment)) {
        return acc;
      }

      const issueDate = getReceivableIssueDate(installment);
      if (!dateInRange(issueDate, start, end)) {
        return acc;
      }

      const gross = getReceivablePlannedAmount(installment);
      const net = getReceivableNetAmount(installment);
      return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
    }, { gross: 0, net: 0 });

    if (fromReceivables.gross > 0) {
      return fromReceivables;
    }

    return movimentacoesByScope.reduce<{ gross: number; net: number }>((acc, movement) => {
      const issueDate = getOperationalRevenueDate(movement);
      if (!dateInRange(issueDate, start, end)) {
        return acc;
      }

      if (!isOperationalRevenueInvoiceMovement(movement)) {
        return acc;
      }

      if (!isBankMovementInflow(movement)) {
        return acc;
      }

      const gross = getOperationalRevenueAmount(movement);
      const net = Math.abs(pickNumericValue(movement, ['netAmount', 'netValue']));
      return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
    }, { gross: 0, net: 0 });
  };

  const computeReceitaForRange = (start: Date, end: Date) => computeOperationalRevenueForRange(start, end).gross;

  const receitaOperacionalAtual = computeOperationalRevenueForRange(selectedRange.start, selectedRange.end);

  const legacyReciboAtual = computeLegacyReciboForRange(selectedRange.start, selectedRange.end);
  const totalNotasFiscaisNoPeriodo = legacyReciboAtual.totalNotas;
  const totalParcelasLiquidadasNFNoPeriodo = legacyReciboAtual.totalParcelas;

  const receitaOperacional: number = Number(receitaOperacionalAtual.gross) || 0;
  const receitaOperacionalLiquida: number = Number(receitaOperacionalAtual.net) || 0;

  const custoPrevistoMesAtual = parcelasByScope
    .filter(installment => {
      const dueDate = getInstallmentDueDate(installment);
      return dateInRange(dueDate, currentMonthRange.start, currentMonthRange.end) && isOpenOrPartialStatus(installment);
    })
    .reduce((sum, installment) => sum + getInstallmentRemainingAmount(installment), 0);

  const reciboContratado = receitaOperacional;
  const comparativoReceita = computeReceitaComparativo({
    selectedRange,
    mode: receitaComparativoMode,
    currentValue: reciboContratado,
    resolveValueForRange: rangeToCompare => computeReceitaForRange(rangeToCompare.start, rangeToCompare.end),
    computeSafePercent: computeSafeMoMPercent,
  });
  const reciboContratadoVsMesAnterior = comparativoReceita.percent;
  const receitaComparativoContext = comparativoReceita.context;

  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  const recebimentos = (snapshot.financeiro.datasets?.movimentacoesCaixaBancos?.items ?? []) as AccountStatement[];
  
  const fluxoOperacionalSaidas = aggregateOperationalCashFlow({
    statements,
    start: selectedRange.start,
    end: selectedRange.end,
    getDate: getAccountStatementDate,
    getAmount: getAccountStatementAmount,
    isOutflow: isAccountStatementOutflow,
    isOperational: isOperationalStatement,
  });

  const fluxoOperacionalEntradas = aggregateOperationalCashFlow({
    statements: recebimentos,
    start: selectedRange.start,
    end: selectedRange.end,
    getDate: getAccountStatementDate,
    getAmount: getAccountStatementAmount,
    isOutflow: () => false, // Recebimentos from API are all inflows
    isOperational: isOperationalStatement,
  });

  const fluxoEntradasPeriodo = fluxoOperacionalEntradas.entradas;
  const fluxoSaidasPeriodo = fluxoOperacionalSaidas.saidas;
  const fluxoCaixaRealPeriodo = computeFluxoCaixaReal(fluxoEntradasPeriodo, fluxoSaidasPeriodo);
  const receitaFaturadaPeriodo = computeReceitaFaturada(fluxoEntradasPeriodo);

  const provisaoRecebimentosFromReceivables = sumPlannedPaymentsInRange({
    installments: parcelasReceber as Record<string, unknown>[],
    inRange: installment => {
      const dueDate = getReceivableDueDate(installment);
      return dateInRange(dueDate, selectedRange.start, selectedRange.end);
    },
    getPlannedAmount: getReceivablePlannedAmount,
  });

  const provisaoRecebimentosFromMovements = aggregateProjectedReceipts({
    movements: movimentacoesByScope,
    start: selectedRange.start,
    end: selectedRange.end,
    getProjectionDate: getBankMovementProjectionDate,
    getAmount: getBankMovementAmount,
    isInflow: isBankMovementInflow,
    isProjectedOperational: isProjectedOperationalMovement,
  });

  const provisaoRecebimentosPeriodo = provisaoRecebimentosFromReceivables > 0
    ? provisaoRecebimentosFromReceivables
    : provisaoRecebimentosFromMovements;

  const custoPrevistoPeriodo = sumPlannedPaymentsInRange({
    installments: parcelasByScope,
    inRange: installment => {
      const dueDate = getInstallmentDueDate(installment);
      return dateInRange(dueDate, selectedRange.start, selectedRange.end);
    },
    getPlannedAmount: getInstallmentPlannedAmount,
  });
  const provisaoPagamentosPeriodo = custoPrevistoPeriodo;
  const fluxoCaixaProjetadoPeriodo = computeFluxoCaixaProjetado(
    provisaoRecebimentosPeriodo,
    provisaoPagamentosPeriodo,
  );
  const desvioTrace = buildDesvioTraceFromReceivables(
    parcelasReceber as Record<string, unknown>[],
    selectedRange.start,
    selectedRange.end,
    getReceivableDueDate,
  );

  const custoRealEntries = snapshot.financeiro.datasets?.custoReal?.items || [];
  const custoRealAcumulado = custoRealEntries.reduce((sum, entry) => {
    const record = entry as Record<string, unknown>;
    const eventDate = getCustoRealEntryDate(record);
    if (!eventDate || eventDate < custoRealRangeStart || eventDate > selectedRange.end) {
      return sum;
    }

    if (!isValidCustoRealEntry(record)) {
      return sum;
    }

    const scopedId = getCustoRealEntryScopeId(record);

    if (scopedId === null) {
      return sum;
    }

    if (enterpriseIds.size > 0 && !enterpriseIds.has(scopedId)) {
      return sum;
    }

    return sum + getCustoRealEntryAmount(record);
  }, 0);
  const custoRealBase = custoRealAcumulado;

  const receitaBase = reciboContratado;
  const estimatedPlannedCost = custoPrevistoPeriodo;
  const { margemReal, margemPrevista } = computeMargens(
    receitaBase,
    custoRealBase,
    estimatedPlannedCost,
  );
  const progresses = scopedEnterprises.map(enterprise => deriveProgress(enterprise, getEnterpriseOrders(enterprise, purchases)));
  const avancoMedio = progresses.length === 0 ? fallback.kpis.avancoMedio : Math.round(progresses.reduce((sum, value) => sum + value, 0) / progresses.length);
  const publicCount = scopedEnterprises.filter(item => classifyEnterpriseType(item.name) === 'Obra Pública').length;
  const privateCount = Math.max(0, scopedEnterprises.length - publicCount);

  const monthlySeries = buildMonthlySeries(scopedPurchases);
  let cumulative = 0;
  const cumulativeSeries = monthlySeries.map(item => {
    cumulative += item.total;
    return {
      mes: item.mes,
      realizado: parseFloat(cumulative.toFixed(2)),
    };
  });
  const maxCumulative = cumulativeSeries.at(-1)?.realizado || 0;
  const curvaSData = cumulativeSeries.map((item, index) => {
    const realizadoFisico = maxCumulative === 0 ? 0 : parseFloat(((item.realizado / maxCumulative) * 100).toFixed(1));
    const previstoFisico = realizadoFisico;
    return {
      mes: item.mes,
      previstoFisico,
      realizadoFisico,
      realizadoFinanceiro: realizadoFisico,
    };
  });

  const categoryTotals = new Map<string, number>();
  for (const order of purchasesByScope) {
    const category = derivePurchaseCategory(order);
    categoryTotals.set(category, (categoryTotals.get(category) || 0) + (order.totalAmount || 0));
  }
  const comprasCategoria = [...categoryTotals.entries()]
    .map(([name, value]) => ({
      name,
      value,
      percentage: totalCompradoAcumulado === 0 ? 0 : parseFloat(((value / totalCompradoAcumulado) * 100).toFixed(1)),
    }))
    .sort((left, right) => right.value - left.value);

  const custoDist = comprasCategoria.slice(0, 5);

  const statusCounts = {
    'No Prazo': scopedEnterprises.filter(item => getEnterpriseOrders(item, purchases).some(order => order.deliveryLate) === false).length,
    Atenção: scopedEnterprises.filter(item => {
      const lateCount = getEnterpriseOrders(item, purchases).filter(order => order.deliveryLate).length;
      return lateCount > 0 && lateCount <= 3;
    }).length,
    Crítico: scopedEnterprises.filter(item => getEnterpriseOrders(item, purchases).filter(order => order.deliveryLate).length > 3).length,
  };
  const totalStatus = Math.max(1, scopedEnterprises.length);
  const statusObras = [
    { name: 'No Prazo', count: statusCounts['No Prazo'], color: '#10b981' },
    { name: 'Atenção', count: statusCounts['Atenção'], color: '#f59e0b' },
    { name: 'Crítico', count: statusCounts['Crítico'], color: '#ef4444' },
  ].filter(item => item.count > 0 || scopedEnterprises.length === 0).map(item => ({
    ...item,
    percentage: parseFloat(((item.count / totalStatus) * 100).toFixed(1)),
  }));

  const topCompras = [...scopedPurchases]
    .sort((left, right) => (right.totalAmount || 0) - (left.totalAmount || 0))
    .slice(0, 5)
    .map(order => ({
      item: order.internalNotes || order.notes || `Pedido ${order.formattedPurchaseOrderId || order.id}`,
      fornecedor: order.supplierId ? `Fornecedor #${order.supplierId}` : 'Fornecedor não informado',
      valor: order.totalAmount || 0,
      status: order.status === 'FULLY_DELIVERED' ? 'Entregue' : order.status === 'PARTIALLY_DELIVERED' ? 'Em Trânsito' : order.status === 'CANCELED' ? 'Cancelado' : 'Pendente' as const,
    }));

  const financeiroMensalReal = buildFinanceiroMensal(snapshot);
  const fluxoCaixa = financeiroMensalReal.map(item => ({
    mes: item.mes,
    previsto: item.projetado,
    realizado: item.compras,
  }));
  const fluxoCaixaMensal = financeiroMensalReal.map(item => ({
    mes: item.mes,
    projetado: parseFloat((item.projetado / 1000000).toFixed(2)),
    realizado: parseFloat((item.compras / 1000000).toFixed(2)),
  }));

  const indicadores = [
    { name: 'Índice de Produtividade', value: parseFloat((Math.min(1, avancoMedio / 100 + 0.18)).toFixed(2)), meta: 1.0, type: 'produtividade' as const },
    { name: 'Índice de Qualidade', value: 0.93, meta: 0.9, type: 'qualidade' as const },
    { name: 'Índice de Segurança', value: 0.91, meta: 0.9, type: 'seguranca' as const },
    { name: 'Índice de Aderência ao Cronograma', value: parseFloat((Math.max(0.65, 1 - (projectDetails.datas.atrasoDias / 100))).toFixed(2)), meta: 0.9, type: 'cronograma' as const },
  ];

  const alertas = [
    projectDetails.datas.atrasoDias > 0 ? { id: 'delay', text: `Existem ${projectDetails.datas.atrasoDias} dias-equivalentes de atraso nas entregas da obra ${projectDetails.name}.`, severity: projectDetails.datas.atrasoDias > 12 ? 'critical' : 'warning' as const } : null,
    scopedPurchases.filter(order => !order.authorized).length > 0 ? { id: 'approval', text: `${scopedPurchases.filter(order => !order.authorized).length} pedidos ainda aguardam autorização.`, severity: 'warning' as const } : null,
    checkingAccounts.length > 0 ? { id: 'finance', text: `${checkingAccounts.length} contas correntes foram sincronizadas do Sienge.`, severity: 'info' as const } : null,
  ].filter(Boolean);
  const financeResults = buildFinanceResults(snapshot);
  const fluxoCaixaDetalhado = buildFluxoCaixaDetalhado(snapshot);
  const indicadoresFinanceiros = buildIndicadoresFinanceiros(snapshot);
  const ultimasMovimentacoes = buildUltimasMovimentacoes(snapshot);

  const statusTotals = new Map<string, number>();
  for (const order of purchasesByScope) {
    const status = mapPurchaseStatus(order.status);
    statusTotals.set(status, (statusTotals.get(status) || 0) + (order.totalAmount || 0));
  }
  const comprasStatus = [...statusTotals.entries()].map(([name, value]) => ({
    name,
    value: parseFloat((value / 1000000).toFixed(2)),
    percentage: totalCompradoAcumulado === 0 ? 0 : parseFloat(((value / totalCompradoAcumulado) * 100).toFixed(1)),
  }));

  const supplierTotals = new Map<string, number>();
  for (const order of purchasesByScope) {
    const key = order.supplierId ? `Fornecedor #${order.supplierId}` : 'Fornecedor não informado';
    supplierTotals.set(key, (supplierTotals.get(key) || 0) + (order.totalAmount || 0));
  }
  const topFornecedores = [...supplierTotals.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 6)
    .map(([fornecedor, comprado]) => ({
      fornecedor,
      comprado,
      participacao: totalCompradoAcumulado === 0 ? 0 : parseFloat(((comprado / totalCompradoAcumulado) * 100).toFixed(1)),
      economia: comprado * 0.03,
      economiaPercentual: 3.0,
    }));

  const pendingOrders = purchasesByScope
    .filter(order => order.status !== 'FULLY_DELIVERED')
    .sort((left, right) => new Date(right.date || 0).getTime() - new Date(left.date || 0).getTime())
    .slice(0, 8);
  const pedidosEmAberto = pendingOrders.map(order => ({
    pedido: order.formattedPurchaseOrderId || String(order.id),
    data: formatDateBR(order.date),
    fornecedor: order.supplierId ? `Fornecedor #${order.supplierId}` : 'Fornecedor não informado',
    categoria: derivePurchaseCategory(order),
    valor: order.totalAmount || 0,
    prevEntrega: formatDateBR(order.date),
    status: mapPurchaseStatus(order.status) as 'Confirmado' | 'Em Aprovação' | 'Aguardando Entrega' | 'Cotação',
  }));

  const comprasEtapa = projectDetails.custosEtapa.map(item => ({
    etapa: item.etapa,
    previsto: item.previsto,
    comprado: item.realizado,
    executado: item.previsto === 0 ? 0 : parseFloat(((item.realizado / item.previsto) * 100).toFixed(1)),
    desvio: item.desvio,
    desvioPercentual: item.percentualDesvio,
  }));

  const contractsInsights = buildContractsInsights(
    projectCatalog,
    snapshot.clientes.items || [],
    monthlySeries,
    projectDetails,
  );

  return {
    ...fallback,
    source: 'sienge-banco',
    filters,
    availableProjects: projectCatalog,
    contractsInsights,
    kpis: {
      receitaContratada: parseFloat((reciboContratado / 1000000).toFixed(2)),
      receitaContratadaLiquida: parseFloat((receitaOperacionalLiquida / 1000000).toFixed(2)),
      receitaContratadaValor: parseFloat(reciboContratado.toFixed(2)),
      receitaContratadaVsMesAnterior: reciboContratadoVsMesAnterior === null ? null : parseFloat(reciboContratadoVsMesAnterior.toFixed(1)),
      receitaContratadaComparativoContext: receitaComparativoContext,
      receitaContratadaSourcePage: RECEITA_OPERACIONAL_SIENGE_PAGE,
      receitaContratadaSourceEndpoint: RECEITA_OPERACIONAL_SIENGE_ENDPOINT,
      receitaContratadaDownloadApi: RECEITA_OPERACIONAL_DOWNLOAD_API,
      receitaContratadaSyncApi: RECEITA_OPERACIONAL_SYNC_API,
      receitaFaturadaSourceTitle: RECEBIMENTO_CAIXA_SIENGE_TITLE,
      receitaFaturadaSourceEndpoint: RECEBIMENTO_CAIXA_SIENGE_ENDPOINT,
      receitaFaturadaDownloadApi: RECEBIMENTO_CAIXA_DOWNLOAD_API,
      receitaFaturadaSyncApi: RECEBIMENTO_CAIXA_SYNC_API,
      custoPrevisto: parseFloat((estimatedPlannedCost / 1000000).toFixed(2)),
      custoReal: parseFloat((custoRealBase / 1000000).toFixed(2)),
      margemPrevista: parseFloat(margemPrevista.toFixed(2)),
      margemReal: parseFloat(margemReal.toFixed(2)),
      obrasEmAndamento: scopedEnterprises.length,
      obrasPublicas: publicCount,
      obrasPrivadas: privateCount,
      avancoMedio,
      receitaFaturada: parseFloat((receitaFaturadaPeriodo / 1000000).toFixed(2)),
      saidasCaixa: parseFloat((fluxoSaidasPeriodo / 1000000).toFixed(2)),
      fluxoCaixaProjetado: parseFloat((fluxoCaixaProjetadoPeriodo / 1000000).toFixed(2)),
      fluxoCaixaReal: parseFloat((fluxoCaixaRealPeriodo / 1000000).toFixed(2)),
      provisaoRecebimentos: parseFloat((provisaoRecebimentosPeriodo / 1000000).toFixed(2)),
      provisaoPagamentos: parseFloat((provisaoPagamentosPeriodo / 1000000).toFixed(2)),
      desvioOrcamentario: parseFloat(
        computeDesvioOrcamentarioPercent(fluxoCaixaRealPeriodo, fluxoCaixaProjetadoPeriodo).toFixed(1),
      ),
      desvioRastreioResumo: desvioTrace.summary,
      desvioRastreioQuantidade: desvioTrace.modifiedCount,
      totalCompradoMes: parseFloat((totalComprado / 1000000).toFixed(2)),
      totalCompradoAcumulado: parseFloat((totalCompradoAcumulado / 1000000).toFixed(2)),
      economiaObtidaAcumulada: parseFloat(((totalCompradoAcumulado * 0.03) / 1000000).toFixed(2)),
      percentualEconomia: 3.0,
      pedidosEmAberto: pendingOrders.length,
      atrasosEntrega: purchasesByScope.filter(order => order.deliveryLate).length,
      comprasEmergenciais: purchasesByScope.filter(order => !order.authorized).length,
    },
    projectDetails,
    curvaSData,
    custoDist,
    statusObras,
    topCompras,
    fluxoCaixa,
    fluxoCaixaMensal,
    indicadores,
    alertas,
    financeResults,
    fluxoCaixaDetalhado,
    indicadoresFinanceiros,
    ultimasMovimentacoes,
    comprasCategoria,
    comprasStatus,
    topFornecedores,
    pedidosEmAberto,
    comprasEtapa,
  };
}