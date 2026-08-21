import { AuditDetailItem } from '../../../types';

function asNumber(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function asDateLabel(value: unknown) {
  if (typeof value !== 'string' || !value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR').format(parsed);
}

function asTimeLabel(value: unknown) {
  if (typeof value !== 'string' || !value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}

function firstOf(items: Array<Record<string, unknown>>) {
  return items.length > 0 ? items[0] : null;
}

function firstString(value: unknown) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractClientName(item: Record<string, unknown> | null) {
  if (!item) return '-';

  return (
    firstString(item.clientName) ??
    firstString(item.cliente) ??
    firstString(item.customerName) ??
    firstString(item.customer) ??
    firstString(item.client) ??
    firstString(item.companyName) ??
    firstString(item.nomeCliente) ??
    '-'
  );
}

function extractWorkId(item: Record<string, unknown> | null) {
  if (!item) return null;

  const value =
    item.obraId ??
    item.workId ??
    item.projectId ??
    item.enterpriseId ??
    item.constructionId ??
    item.jobId;

  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function extractMaterialLabel(item: Record<string, unknown> | null) {
  if (!item) return null;

  return (
    firstString(item.materialDescription) ??
    firstString(item.material) ??
    firstString(item.itemDescription) ??
    firstString(item.item) ??
    firstString(item.description) ??
    firstString(item.history) ??
    null
  );
}

function extractEventDateRaw(item: Record<string, unknown> | null) {
  if (!item) return null;

  const value =
    item.issueDate ??
    item.movementDate ??
    item.createdAt ??
    item.date ??
    item.accountingDate ??
    item.eventDate ??
    item.paymentDate;

  return typeof value === 'string' ? value : null;
}

function extractEventValue(item: Record<string, unknown> | null) {
  if (!item) return 0;

  return asNumber(
    item.itemsTotalAmount ??
    item.totalAmount ??
    item.eventAmount ??
    item.value ??
    item.amount,
  );
}

function buildNarrative(action: string, item: Record<string, unknown> | null) {
  const rawDate = extractEventDateRaw(item);
  const dateLabel = rawDate ? asDateLabel(rawDate) : '-';
  const timeLabel = rawDate ? asTimeLabel(rawDate) : '-';
  const client = extractClientName(item);
  const value = formatCurrency(Math.abs(extractEventValue(item)));
  const workId = extractWorkId(item);
  const material = extractMaterialLabel(item);

  const parts = [
    `Cliente: ${client}`,
    `Valor: ${value}`,
    `Horário: ${timeLabel}`,
    `Data: ${dateLabel}`,
  ];

  if (workId) {
    parts.push(`ID obra: ${workId}`);
  }

  if (material) {
    parts.push(`Material: ${material}`);
  }

  return `Carga ${dateLabel} ${action} (${parts.join(', ')})`;
}

export function buildNfpgAuditDescription(items: Array<Record<string, unknown>>) {
  return buildNarrative('Notafiscal paga', firstOf(items));
}

export function buildRfaturadaAuditDescription(items: Array<Record<string, unknown>>) {
  return buildNarrative('Receita faturada', firstOf(items));
}

export function buildInsumoCompradoAuditDescription(items: Array<Record<string, unknown>>) {
  return buildNarrative('insumo comprado', firstOf(items));
}

export function buildCustoRealAuditDescription(items: Array<Record<string, unknown>>) {
  return buildNarrative('custo real lançado', firstOf(items));
}

export function getAuditClientName(details: AuditDetailItem[]) {
  const client = details.find(item => item.label === 'Cliente');
  return client?.value ?? '-';
}

export function buildNfpgAuditDetails(items: Array<Record<string, unknown>>): AuditDetailItem[] {
  const totalValue = items.reduce((sum, item) => {
    return sum + asNumber(item.itemsTotalAmount ?? item.totalAmount ?? item.value ?? item.amount);
  }, 0);

  const latest = firstOf(items);

  return [
    { label: 'Transações (NF)', value: String(items.length) },
    { label: 'Valor total NF', value: formatCurrency(totalValue) },
    { label: 'Última NF', value: String(latest?.number ?? latest?.billId ?? '-') },
    { label: 'Data da última NF', value: asDateLabel(latest?.issueDate ?? latest?.movementDate ?? latest?.createdAt) },
    { label: 'Cliente', value: extractClientName(latest) },
    { label: 'ID obra', value: extractWorkId(latest) ?? '-' },
    { label: 'Material', value: extractMaterialLabel(latest) ?? '-' },
    { label: 'Documento', value: String(latest?.documentId ?? latest?.series ?? '-') },
    { label: 'Fornecedor/Item', value: String(latest?.supplierId ?? latest?.notes ?? '-') },
  ];
}

export function buildRfaturadaAuditDetails(items: Array<Record<string, unknown>>): AuditDetailItem[] {
  const totalValue = items.reduce((sum, item) => sum + Math.abs(asNumber(item.value ?? item.amount)), 0);
  const latest = firstOf(items);

  return [
    { label: 'Transações bancárias', value: String(items.length) },
    { label: 'Valor movimentado', value: formatCurrency(totalValue) },
    { label: 'Última transação', value: String(latest?.documentNumber ?? latest?.id ?? '-') },
    { label: 'Data da transação', value: asDateLabel(latest?.date ?? latest?.movementDate ?? latest?.accountingDate) },
    { label: 'Cliente', value: extractClientName(latest) },
    { label: 'ID obra', value: extractWorkId(latest) ?? '-' },
    { label: 'Material', value: extractMaterialLabel(latest) ?? '-' },
    { label: 'Tipo', value: String(latest?.type ?? '-') },
    { label: 'Item/Histórico', value: String(latest?.description ?? latest?.history ?? '-') },
  ];
}

export function buildCustoRealAuditDetails(items: Array<Record<string, unknown>>): AuditDetailItem[] {
  const totalValue = items.reduce((sum, item) => sum + Math.abs(asNumber(item.eventAmount ?? item.value ?? item.amount)), 0);
  const latest = firstOf(items);

  return [
    { label: 'Eventos de custo', value: String(items.length) },
    { label: 'Valor total custo real', value: formatCurrency(totalValue) },
    { label: 'Última transação', value: String(latest?.documentNumber ?? latest?.id ?? '-') },
    { label: 'Data do evento', value: asDateLabel(latest?.eventDate ?? latest?.date ?? latest?.paymentDate) },
    { label: 'Cliente', value: extractClientName(latest) },
    { label: 'ID obra', value: extractWorkId(latest) ?? '-' },
    { label: 'Material', value: extractMaterialLabel(latest) ?? '-' },
    { label: 'Categoria', value: String(latest?.category ?? '-') },
    { label: 'Item/Descrição', value: String(latest?.description ?? '-') },
  ];
}

export function buildLoadAuditDetails(
  startDate: string,
  endDate: string,
  nfpgTotal: number,
  rfaturadaTotal: number,
  custoRealTotal: number,
): AuditDetailItem[] {
  return [
    { label: 'Período carregado', value: `${startDate} até ${endDate}` },
    { label: 'NFpg total', value: String(nfpgTotal) },
    { label: 'Rfaturada total', value: String(rfaturadaTotal) },
    { label: 'Custo Real total', value: String(custoRealTotal) },
  ];
}
