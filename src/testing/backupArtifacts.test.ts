import { describe, expect, it } from 'vitest';
import { getLegacyBackupSnapshotFiles } from '../modules/financeiro/services/backupArtifacts';

describe('getLegacyBackupSnapshotFiles', () => {
  it('deve identificar apenas snapshots versionados da mesma base', () => {
    const files = [
      'NFpg.xlsx',
      'NFpg-20260710_1226.xlsx',
      'NFpg-20260709_2302.xlsx',
      'Rfaturada-20260710_1226.xlsx',
      'readme.txt',
    ];

    expect(getLegacyBackupSnapshotFiles(files, 'NFpg.xlsx')).toEqual([
      'NFpg-20260710_1226.xlsx',
      'NFpg-20260709_2302.xlsx',
    ]);
  });
});