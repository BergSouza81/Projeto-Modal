import { describe, expect, it } from 'vitest';
import {
  TOP_CARDS_TABS,
  TOP_CARDS_TABS_EXECUTIVO,
  TOP_CARDS_TABS_OPERACIONAL,
  TOP_CARDS_VIEWPORTS,
  buildTopCardsSnapshotName,
} from './topCardsVisualConfig';

describe('topCardsVisualConfig', () => {
  it('deve cobrir todas as abas com cards superiores', () => {
    expect(TOP_CARDS_TABS.map(tab => tab.id)).toEqual([
      'visao_geral',
      'financeiro',
      'compras',
      'suprimentos',
      'rh',
      'qualidade',
      'relatorios',
    ]);
  });

  it('deve usar testIds e snapshotKeys unicos', () => {
    const testIds = TOP_CARDS_TABS.map(tab => tab.testId);
    const snapshotKeys = TOP_CARDS_TABS.map(tab => tab.snapshotKey);

    expect(new Set(testIds).size).toBe(testIds.length);
    expect(new Set(snapshotKeys).size).toBe(snapshotKeys.length);
  });

  it('deve manter os 5 breakpoints principais', () => {
    expect(TOP_CARDS_VIEWPORTS.map(viewport => viewport.label)).toEqual([
      'mobile-390',
      'tablet-768',
      'desktop-1280',
      'fullhd-1920',
      'ultrawide-2560',
    ]);
  });

  it('deve separar abas por dominio sem sobreposicao', () => {
    expect(TOP_CARDS_TABS_EXECUTIVO.map(tab => tab.id)).toEqual([
      'visao_geral',
      'financeiro',
      'compras',
    ]);

    expect(TOP_CARDS_TABS_OPERACIONAL.map(tab => tab.id)).toEqual([
      'suprimentos',
      'rh',
      'qualidade',
      'relatorios',
    ]);

    const merged = [...TOP_CARDS_TABS_EXECUTIVO, ...TOP_CARDS_TABS_OPERACIONAL].map(tab => tab.id);
    expect(merged).toEqual(TOP_CARDS_TABS.map(tab => tab.id));
  });

  it('deve gerar nome de snapshot deterministico', () => {
    expect(buildTopCardsSnapshotName('financeiro', 'desktop-1280')).toBe('top-cards-financeiro-desktop-1280.png');
  });
});
