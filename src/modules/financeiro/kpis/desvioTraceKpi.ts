type ReceivableLike = Record<string, unknown>;

export type DesvioTraceResult = {
  modifiedCount: number;
  summary: string;
};

function toIsoDate(value: unknown) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeDocId(entry: ReceivableLike) {
  const candidate = entry.documentNumber
    ?? entry.number
    ?? entry.billId
    ?? entry.id
    ?? null;

  return candidate === null ? null : String(candidate);
}

export function buildDesvioTraceFromReceivables(
  receivables: ReceivableLike[],
  start: Date,
  end: Date,
  getDueDate: (entry: ReceivableLike) => Date | null,
): DesvioTraceResult {
  const modifiedDocs = new Set<string>();

  for (const entry of receivables) {
    const dueDate = getDueDate(entry);
    if (!dueDate || dueDate < start || dueDate > end) {
      continue;
    }

    const createdAt = toIsoDate(entry.createdAt);
    const modifiedAt = toIsoDate(entry.modifiedAt);
    if (!modifiedAt) {
      continue;
    }

    const wasModified = !createdAt || modifiedAt.getTime() > createdAt.getTime();
    if (!wasModified) {
      continue;
    }

    const docId = normalizeDocId(entry);
    if (docId) {
      modifiedDocs.add(docId);
    }
  }

  const modifiedCount = modifiedDocs.size;
  const summary = modifiedCount > 0
    ? `${modifiedCount} documento(s) de medição com alteração no período.`
    : 'Sem alteração de medição rastreável no período.';

  return {
    modifiedCount,
    summary,
  };
}
