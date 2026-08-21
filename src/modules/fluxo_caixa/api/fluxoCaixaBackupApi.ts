export type FluxoCaixaSyncResponse = {
  ok: boolean;
  endpointUsed: string;
  total: number;
  fetchedInWindow: number;
  incrementalWindow: { startDate: string; endDate: string };
  lastSyncAt: string;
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

export async function syncFluxoCaixaBackup(): Promise<FluxoCaixaSyncResponse> {
  const response = await fetch('/api/fluxocaixa/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trigger: 'manual' }),
  });

  return parseJson<FluxoCaixaSyncResponse>(response);
}
