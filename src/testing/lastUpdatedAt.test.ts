import { describe, expect, it } from 'vitest';
import { formatLastUpdatedAt, getMostRecentSyncAt } from '../modules/financeiro/services/lastUpdatedAt';

describe('lastUpdatedAt utils', () => {
  it('deve retornar o timestamp mais recente entre múltiplos candidatos', () => {
    const result = getMostRecentSyncAt([
      '2026-07-10T12:26:33.125Z',
      null,
      '2026-07-10T12:26:36.393Z',
      '2026-07-10T12:26:38.991Z',
    ]);

    expect(result).toBe('2026-07-10T12:26:38.991Z');
  });

  it('deve ignorar entradas inválidas ao escolher o timestamp mais recente', () => {
    const result = getMostRecentSyncAt(['invalido', undefined, '2026-07-10T12:26:36.393Z']);

    expect(result).toBe('2026-07-10T12:26:36.393Z');
  });

  it('deve formatar data válida no padrão exibível', () => {
    const result = formatLastUpdatedAt('2026-07-10T12:26:38.991Z');

    expect(result).toContain('10/07/2026');
  });

  it('deve exibir fallback quando não houver data válida', () => {
    expect(formatLastUpdatedAt(null)).toBe('Sem atualização');
    expect(formatLastUpdatedAt('invalido')).toBe('Sem atualização');
  });
});
