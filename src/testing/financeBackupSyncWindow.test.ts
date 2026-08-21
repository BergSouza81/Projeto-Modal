import { describe, expect, it } from 'vitest';
import { buildBackupSyncWindow } from '../modules/financeiro/services/backupSyncWindow';

describe('buildBackupSyncWindow', () => {
  it('deve iniciar no mínimo quando ainda não existe cache', () => {
    const window = buildBackupSyncWindow({
      hasCache: false,
      now: new Date('2026-07-10T12:00:00.000Z'),
      minDate: '2026-01-01',
      maxDate: '2027-01-01',
    });

    expect(window).toEqual({
      startDate: '2026-01-01',
      endDate: '2027-01-01',
    });
  });

  it('deve limitar a janela incremental para os ultimos 3 dias quando existe cache', () => {
    const window = buildBackupSyncWindow({
      hasCache: true,
      now: new Date('2026-07-10T12:00:00.000Z'),
      days: 3,
      minDate: '2026-01-01',
      maxDate: '2027-01-01',
    });

    expect(window).toEqual({
      startDate: '2026-07-07',
      endDate: '2026-07-10',
    });
  });

  it('deve respeitar o teto de data do periodo de backup', () => {
    const window = buildBackupSyncWindow({
      hasCache: true,
      now: new Date('2027-01-15T12:00:00.000Z'),
      days: 3,
      minDate: '2026-01-01',
      maxDate: '2027-01-01',
    });

    expect(window).toEqual({
      startDate: '2027-01-01',
      endDate: '2027-01-01',
    });
  });
});
