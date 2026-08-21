import { AuditEntry, FilterState } from '../../../types';
import { LISTA_CLIENTES, LISTA_OBRAS, LISTA_PERIODOS, LISTA_RESPONSAVEIS } from '../../../data';
import { DashboardFilterOptions, SiengeBancoSnapshot } from '../../../bancoData';

export type DatePreset = 'ultimos30' | 'mesAtual' | 'trimestre' | 'custom';

export type ModuleTab =
  | 'visao_geral'
  | 'financeiro'
  | 'fluxo_caixa'
  | 'suprimentos'
  | 'compras'
  | 'rh'
  | 'relatorios'
  | 'obras'
  | '5d_obra'
  | 'qualidade';

export interface ModuleState {
  filters: FilterState;
  filterOptions: DashboardFilterOptions;
  dateRange: { startDate: string; endDate: string };
  datePreset: DatePreset;
  snapshot: SiengeBancoSnapshot | null;
  isRefreshing: boolean;
  refreshError: string | null;
  lastUpdatedAt: string | null;
  auditEntries: AuditEntry[];
}

export const MODULE_TABS: ModuleTab[] = [
  'visao_geral',
  'financeiro',
  'fluxo_caixa',
  'suprimentos',
  'compras',
  'rh',
  'relatorios',
  'obras',
  '5d_obra',
  'qualidade',
];

export const defaultFilterOptions: DashboardFilterOptions = {
  obras: LISTA_OBRAS,
  periodos: LISTA_PERIODOS,
  clientes: LISTA_CLIENTES,
  empresas: ['Todas'],
  responsaveis: LISTA_RESPONSAVEIS,
};

const formatAsIsoDate = (value: Date) => value.toISOString().slice(0, 10);

export const clampDate = (isoDate: string, minDate: string, maxDate: string) => {
  if (isoDate < minDate) return minDate;
  if (isoDate > maxDate) return maxDate;
  return isoDate;
};

export const buildDefaultDateRange = (minDate: string, maxDate: string) => {
  return {
    startDate: minDate,
    endDate: maxDate,
  };
};

export const buildRangeFromPreset = (
  preset: Exclude<DatePreset, 'custom'>,
  minDate: string,
  maxDate: string,
) => {
  const today = new Date();
  const end = new Date(today);
  const start = new Date(today);

  if (preset === 'ultimos30') {
    start.setDate(start.getDate() - 30);
  } else if (preset === 'mesAtual') {
    start.setDate(1);
  } else {
    start.setMonth(start.getMonth() - 2);
  }

  const startDate = clampDate(formatAsIsoDate(start), minDate, maxDate);
  const endDate = clampDate(formatAsIsoDate(end), minDate, maxDate);

  return {
    startDate: startDate <= endDate ? startDate : endDate,
    endDate: endDate >= startDate ? endDate : startDate,
  };
};

export const createInitialModuleState = (minDate: string, maxDate: string): ModuleState => ({
  filters: {
    obra: 'Todas',
    periodo: 'Este Mês',
    cliente: 'Todos',
    empresa: 'Todas',
    responsavel: 'Todos',
  },
  filterOptions: defaultFilterOptions,
  dateRange: buildDefaultDateRange(minDate, maxDate),
  datePreset: 'custom',
  snapshot: null,
  isRefreshing: false,
  refreshError: null,
  lastUpdatedAt: null,
  auditEntries: [],
});

export const createInitialModuleStates = (minDate: string, maxDate: string): Record<ModuleTab, ModuleState> => {
  return MODULE_TABS.reduce((acc, tab) => {
    acc[tab] = createInitialModuleState(minDate, maxDate);
    return acc;
  }, {} as Record<ModuleTab, ModuleState>);
};
