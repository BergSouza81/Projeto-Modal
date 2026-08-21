import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCustoRealBackupData } from '../modules/financeiro/api/custoRealBackupApi';
import { loadNfpgBackupData } from '../modules/financeiro/api/nfpgBackupApi';
import { loadRfaturadaBackupData } from '../modules/financeiro/api/rfaturadaBackupApi';
import { syncCustoRealBackup } from '../modules/financeiro/api/custoRealBackupApi';
import { syncNfpgBackup } from '../modules/financeiro/api/nfpgBackupApi';
import { syncRfaturadaBackup } from '../modules/financeiro/api/rfaturadaBackupApi';

function setupFetchMock() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    return new Response(
      JSON.stringify({
        source: 'test',
        startDate: '2026-07-07',
        endDate: '2026-07-10',
        total: 1,
        generatedAt: '2026-07-10T12:00:00.000Z',
        lastSyncAt: '2026-07-10T12:00:00.000Z',
        items: [{ id: 1, value: 123 }],
        ok: true,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Backup Finance API', () => {
  it('deve consultar NFpg com o filtro de datas informado', async () => {
    const fetchMock = setupFetchMock();

    const result = await loadNfpgBackupData({ startDate: '2026-07-07', endDate: '2026-07-10' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/nfpg/data?startDate=2026-07-07&endDate=2026-07-10');
    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
  });

  it('deve consultar Rfaturada com o filtro de datas informado', async () => {
    const fetchMock = setupFetchMock();

    const result = await loadRfaturadaBackupData({ startDate: '2026-07-07', endDate: '2026-07-10' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/rfaturada/data?startDate=2026-07-07&endDate=2026-07-10');
    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
  });

  it('deve consultar CustoReal com o filtro de datas informado', async () => {
    const fetchMock = setupFetchMock();

    const result = await loadCustoRealBackupData({ startDate: '2026-07-07', endDate: '2026-07-10' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/custoreal/data?startDate=2026-07-07&endDate=2026-07-10');
    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
  });

  it('deve acionar sync de NFpg no endpoint correto', async () => {
    const fetchMock = setupFetchMock();

    const result = await syncNfpgBackup();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/nfpg/sync');
    expect((fetchMock.mock.calls[0][1] as RequestInit | undefined)?.method).toBe('POST');
    expect(result.ok).toBe(true);
  });

  it('deve acionar sync de Rfaturada no endpoint correto', async () => {
    const fetchMock = setupFetchMock();

    const result = await syncRfaturadaBackup();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/rfaturada/sync');
    expect((fetchMock.mock.calls[0][1] as RequestInit | undefined)?.method).toBe('POST');
    expect(result.ok).toBe(true);
  });

  it('deve acionar sync de CustoReal no endpoint correto', async () => {
    const fetchMock = setupFetchMock();

    const result = await syncCustoRealBackup();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/custoreal/sync');
    expect((fetchMock.mock.calls[0][1] as RequestInit | undefined)?.method).toBe('POST');
    expect(result.ok).toBe(true);
  });
});
