import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const backupRoot = path.resolve(process.cwd(), 'public', 'banco', 'backup');

const requiredBackups = [
  { folder: 'Financeiro/NFpg', cache: 'nfpg-cache.json', state: 'sync-state.json' },
  { folder: 'Financeiro/Rfaturada', cache: 'rfaturada-cache.json', state: 'sync-state.json' },
  { folder: 'Financeiro/CustoReal', cache: 'custo-real-cache.json', state: 'sync-state.json' },
  { folder: 'Compras/API', cache: 'compras-cache.json', state: 'sync-state.json' },
  { folder: 'Obras/API', cache: 'obras-cache.json', state: 'sync-state.json' },
  { folder: 'Suprimentos/API', cache: 'suprimentos-cache.json', state: 'sync-state.json' },
  { folder: 'Almoxarifado/API', cache: 'almoxarifado-cache.json', state: 'sync-state.json' },
  { folder: 'RH/API', cache: 'rh-cache.json', state: 'sync-state.json' },
  { folder: 'Obras5D/API', cache: 'obras-5d-cache.json', state: 'sync-state.json' },
] as const;

describe('Cobertura de backup solicitada nos READMEs', () => {
  it('deve ter pastas e arquivos de backup para todos os módulos', () => {
    for (const mod of requiredBackups) {
      const folderPath = path.join(backupRoot, mod.folder);
      const cachePath = path.join(folderPath, mod.cache);
      const statePath = path.join(folderPath, mod.state);

      expect(existsSync(folderPath)).toBe(true);
      expect(existsSync(cachePath)).toBe(true);
      expect(existsSync(statePath)).toBe(true);
    }
  });

  it('deve manter JSONs de cache e state válidos', () => {
    for (const mod of requiredBackups) {
      const cachePath = path.join(backupRoot, mod.folder, mod.cache);
      const statePath = path.join(backupRoot, mod.folder, mod.state);

      const cache = JSON.parse(readFileSync(cachePath, 'utf8')) as Record<string, unknown>;
      const state = JSON.parse(readFileSync(statePath, 'utf8')) as Record<string, unknown>;

      expect(typeof cache).toBe('object');
      expect(typeof state).toBe('object');
      expect(
        Object.prototype.hasOwnProperty.call(cache, 'source') ||
          Object.prototype.hasOwnProperty.call(cache, 'endpointUsed') ||
          Object.prototype.hasOwnProperty.call(cache, 'generatedAt'),
      ).toBe(true);
      expect(
        Object.prototype.hasOwnProperty.call(state, 'source') ||
          Object.prototype.hasOwnProperty.call(state, 'lastSyncAt'),
      ).toBe(true);
    }
  });
});
