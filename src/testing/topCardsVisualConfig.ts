export type TopCardsTabId =
  | 'visao_geral'
  | 'financeiro'
  | 'compras'
  | 'suprimentos'
  | 'rh'
  | 'qualidade'
  | 'relatorios';

export type TopCardsTab = {
  id: TopCardsTabId;
  domain: 'executivo' | 'operacional';
  sidebarLabelRegex: RegExp;
  testId: string;
  snapshotKey: string;
};

export type VisualViewport = {
  label: string;
  width: number;
  height: number;
};

export const TOP_CARDS_TABS: readonly TopCardsTab[] = [
  {
    id: 'visao_geral',
    domain: 'executivo',
    sidebarLabelRegex: /VISAO\s+GERAL|VISÃO\s+GERAL/i,
    testId: 'kpi-grid-general',
    snapshotKey: 'visao-geral',
  },
  {
    id: 'financeiro',
    domain: 'executivo',
    sidebarLabelRegex: /^FINANCEIROS$/i,
    testId: 'kpi-grid-financial',
    snapshotKey: 'financeiro',
  },
  {
    id: 'compras',
    domain: 'executivo',
    sidebarLabelRegex: /^CONTRATOS$/i,
    testId: 'kpi-grid-purchasing',
    snapshotKey: 'compras',
  },
  {
    id: 'suprimentos',
    domain: 'operacional',
    sidebarLabelRegex: /^SUPRIMENTOS$/i,
    testId: 'top-cards-suprimentos',
    snapshotKey: 'suprimentos',
  },
  {
    id: 'rh',
    domain: 'operacional',
    sidebarLabelRegex: /^RH$/i,
    testId: 'top-cards-rh',
    snapshotKey: 'rh',
  },
  {
    id: 'qualidade',
    domain: 'operacional',
    sidebarLabelRegex: /^QUALIDADE$/i,
    testId: 'top-cards-qualidade',
    snapshotKey: 'qualidade',
  },
  {
    id: 'relatorios',
    domain: 'operacional',
    sidebarLabelRegex: /^RELATORIO$|^RELATÓRIO$/i,
    testId: 'top-cards-relatorios',
    snapshotKey: 'relatorios',
  },
] as const;

export const TOP_CARDS_TABS_EXECUTIVO = TOP_CARDS_TABS.filter(tab => tab.domain === 'executivo');
export const TOP_CARDS_TABS_OPERACIONAL = TOP_CARDS_TABS.filter(tab => tab.domain === 'operacional');

export const TOP_CARDS_VIEWPORTS: readonly VisualViewport[] = [
  { label: 'mobile-390', width: 390, height: 844 },
  { label: 'tablet-768', width: 768, height: 1024 },
  { label: 'desktop-1280', width: 1280, height: 900 },
  { label: 'fullhd-1920', width: 1920, height: 1080 },
  { label: 'ultrawide-2560', width: 2560, height: 1080 },
] as const;

export function buildTopCardsSnapshotName(snapshotKey: string, viewportLabel: string): string {
  return `top-cards-${snapshotKey}-${viewportLabel}.png`;
}
