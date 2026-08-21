export type RecebimentoCaixaDateRange = {
  startDate: string;
  endDate: string;
};

export type RecebimentoCaixaDataResponse = {
  source: string;
  startDate: string;
  endDate: string;
  total: number;
  generatedAt: string | null;
  lastSyncAt: string | null;
  items: Array<Record<string, unknown>>;
};

export type RecebimentoCaixaSyncResponse = {
  ok: boolean;
  endpointUsed: string;
  total: number;
  fetchedInWindow: number;
  incrementalWindow: { startDate: string; endDate: string };
  lastSyncAt: string;
  syncError?: string | null;
};

async function parseJson<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof (payload as { message?: unknown }).message === 'string'
        ? String((payload as { message: string }).message)
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload as T;
}

export async function loadRecebimentoCaixaBackupData(range: RecebimentoCaixaDateRange): Promise<RecebimentoCaixaDataResponse> {
  const query = new URLSearchParams({
    startDate: range.startDate,
    endDate: range.endDate,
  });

  const response = await fetch(`/api/recebimento/data?${query.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  });

  return parseJson<RecebimentoCaixaDataResponse>(response);
}

export async function syncRecebimentoCaixaBackup(): Promise<RecebimentoCaixaSyncResponse> {
  const response = await fetch('/api/recebimento/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trigger: 'manual' }),
  });

  return parseJson<RecebimentoCaixaSyncResponse>(response);
}
