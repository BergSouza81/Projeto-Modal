import React from 'react';
import {
  LayoutDashboard,
  Building2,
  Box,
  TrendingUp,
  LineChart,
  Truck,
  Users,
  ShoppingCart,
  Award,
  FileText,
  RotateCcw,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  ClipboardList,
  Download,
  Search,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AuditEntry, AuditModule, FilterState } from '../types';
import { formatLastUpdatedAt } from '../modules/financeiro/services/lastUpdatedAt';
import { filterAuditEntries } from '../modules/financeiro/services/auditFilter';

interface SidebarOptions {
  obras: string[];
  periodos: string[];
  clientes: string[];
  empresas: string[];
  responsaveis: string[];
}

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onObraChange: (obra: string) => void;
  lastUpdatedAt: string | null;
  auditEntries: AuditEntry[];
  options: SidebarOptions;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  filters,
  setFilters,
  onObraChange,
  lastUpdatedAt,
  auditEntries,
  options,
}: SidebarProps) {
  const [isAuditOpen, setIsAuditOpen] = React.useState(false);
  const [auditModuleFilter, setAuditModuleFilter] = React.useState<'Todos' | AuditModule>('Todos');
  const [auditSearchTerm, setAuditSearchTerm] = React.useState('');

  const filteredAuditEntries = React.useMemo(
    () => filterAuditEntries(auditEntries, auditModuleFilter, auditSearchTerm),
    [auditEntries, auditModuleFilter, auditSearchTerm],
  );

  const handleExportAuditJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      filter: auditModuleFilter,
      total: filteredAuditEntries.length,
      items: filteredAuditEntries,
    };

    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `auditoria-${auditModuleFilter.toLowerCase().replace(/\s+/g, '-')}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const getDetail = (entry: AuditEntry, label: string) => {
    return entry.details?.find(item => item.label === label)?.value ?? '';
  };

  const stringifyValue = (value: unknown) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
    return JSON.stringify(value);
  };

  const handleExportAuditExcel = () => {
    const workbook = XLSX.utils.book_new();

    const summaryRows = filteredAuditEntries.map(entry => ({
      id: entry.id,
      dataHora: entry.timestamp,
      modulo: entry.module,
      titulo: entry.title,
      descricao: entry.description,
      cliente: getDetail(entry, 'Cliente'),
      totalTransacoes: entry.rawTransactions?.length ?? 0,
      detalhes: (entry.details ?? []).map(detail => `${detail.label}: ${detail.value}`).join(' | '),
    }));

    const transactionsRows = filteredAuditEntries.flatMap(entry => {
      const transactions = entry.rawTransactions ?? [];

      if (transactions.length === 0) {
        return [
          {
            auditId: entry.id,
            modulo: entry.module,
            titulo: entry.title,
            dataHora: entry.timestamp,
            cliente: getDetail(entry, 'Cliente'),
            transacaoIndex: '',
            transacaoJson: '',
          },
        ];
      }

      return transactions.map((transaction, index) => {
        const baseRow: Record<string, string | number> = {
          auditId: entry.id,
          modulo: entry.module,
          titulo: entry.title,
          dataHora: entry.timestamp,
          cliente: getDetail(entry, 'Cliente'),
          transacaoIndex: index + 1,
          transacaoJson: JSON.stringify(transaction),
        };

        for (const [key, value] of Object.entries(transaction)) {
          baseRow[`tx.${key}`] = stringifyValue(value);
        }

        return baseRow;
      });
    });

    const summarySheet = XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ aviso: 'Sem eventos para exportar' }]);
    const transactionsSheet = XLSX.utils.json_to_sheet(
      transactionsRows.length ? transactionsRows : [{ aviso: 'Sem transações para exportar' }],
    );

    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Auditoria');
    XLSX.utils.book_append_sheet(workbook, transactionsSheet, 'Transacoes');

    XLSX.writeFile(workbook, `auditoria-${auditModuleFilter.toLowerCase().replace(/\s+/g, '-')}.xlsx`);
  };

  // Navigation Menu Items with their respective IDs and Icons
  const menuItems = [
    { id: 'visao_geral', label: 'VISÃO GERAL', icon: LayoutDashboard },
    { id: 'financeiro', label: 'FINANCEIROS', icon: TrendingUp },
    { id: 'fluxo_caixa', label: 'FLUXO DE CAIXA', icon: LineChart },
    { id: 'suprimentos', label: 'SUPRIMENTOS', icon: Truck },
    { id: 'compras', label: 'CONTRATOS', icon: ShoppingCart },
    { id: 'rh', label: 'RH', icon: Users },
    { id: 'relatorios', label: 'RELATORIO', icon: FileText },
    { id: 'obras', label: 'OBRAS', icon: Building2 },
    { id: '5d_obra', label: '5D DA OBRA', icon: Box },
    { id: 'qualidade', label: 'QUALIDADE', icon: Award }
  ];

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    if (key === 'obra') {
      onObraChange(value);
      return;
    }

    setFilters(prev => {
      const updated = { ...prev, [key]: value };

      return updated;
    });
  };

  const handleClearFilters = () => {
    setFilters({
      obra: 'Todas',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos'
    });
  };

  return (
    <aside className="w-full md:w-64 bg-[#0a1120] text-slate-300 flex flex-col border-r border-slate-800 shrink-0 h-full overflow-y-auto select-none">
      {/* Brand Logo & Area */}
      <div className="p-4 border-b border-slate-800 flex flex-col gap-1 items-start justify-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center font-bold text-white shadow-md shadow-orange-500/20">
            GP
          </div>
          <div>
            <span className="font-bold tracking-wider text-white text-base">GRUPO</span>
            <span className="font-bold tracking-wider text-orange-500 text-base ml-1">POTENCIAL</span>
          </div>
        </div>
        <p className="text-[10px] text-slate-500 font-mono tracking-widest mt-1">BI & INTEL CORP</p>
      </div>

      {/* Navegação Section */}
      <div className="p-4">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-3">Navegação</p>
        <nav className="flex flex-col gap-1">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold tracking-wider transition-all duration-150 text-left ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-500/10 to-transparent border-l-4 border-orange-500 text-orange-400 bg-orange-500/5'
                    : 'hover:bg-slate-800/40 hover:text-white border-l-4 border-transparent text-slate-400'
                }`}
              >
                <Icon size={16} className={`${isActive ? 'text-orange-500' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Filtros Section */}
      <div className="p-4 border-t border-slate-800/80 mt-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={12} className="text-orange-500" />
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">Filtros</p>
          </div>
          <button
            onClick={handleClearFilters}
            title="Limpar Filtros"
            className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-orange-400 transition-colors"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {/* Obra Filter */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-slate-500">Obra</label>
            <div className="relative">
              <select
                value={filters.obra}
                onChange={e => handleFilterChange('obra', e.target.value)}
                className="w-full bg-[#111c30] text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 pr-8 text-xs font-medium focus:outline-none focus:border-orange-500/60 appearance-none cursor-pointer"
              >
                {options.obras.map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>

          {/* Periodo Filter */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-slate-500">Período</label>
            <div className="relative">
              <select
                value={filters.periodo}
                onChange={e => handleFilterChange('periodo', e.target.value)}
                className="w-full bg-[#111c30] text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 pr-8 text-xs font-medium focus:outline-none focus:border-orange-500/60 appearance-none cursor-pointer"
              >
                {options.periodos.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>

          {/* Cliente Filter */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-slate-500">Cliente</label>
            <div className="relative">
              <select
                value={filters.cliente}
                onChange={e => handleFilterChange('cliente', e.target.value)}
                className="w-full bg-[#111c30] text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 pr-8 text-xs font-medium focus:outline-none focus:border-orange-500/60 appearance-none cursor-pointer"
              >
                {options.clientes.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-slate-500">Empresa</label>
            <div className="relative">
              <select
                value={filters.empresa}
                onChange={e => handleFilterChange('empresa', e.target.value)}
                className="w-full bg-[#111c30] text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 pr-8 text-xs font-medium focus:outline-none focus:border-orange-500/60 appearance-none cursor-pointer"
              >
                {options.empresas.map(empresa => (
                  <option key={empresa} value={empresa}>{empresa}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>

          {/* Responsavel Filter */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-slate-500">Responsável</label>
            <div className="relative">
              <select
                value={filters.responsavel}
                onChange={e => handleFilterChange('responsavel', e.target.value)}
                className="w-full bg-[#111c30] text-slate-200 border border-slate-800 rounded-lg py-1.5 px-2.5 pr-8 text-xs font-medium focus:outline-none focus:border-orange-500/60 appearance-none cursor-pointer"
              >
                {options.responsaveis.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Clear Filters Button explicitly on bottom */}
        <button
          onClick={handleClearFilters}
          className="w-full mt-4 flex items-center justify-center gap-2 py-2 px-3 bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg text-xs font-semibold tracking-wider transition-all border border-slate-700/50 cursor-pointer"
        >
          <RotateCcw size={12} />
          Limpar Filtros
        </button>
      </div>

      {/* Footer Info Area */}
      <div className="p-4 border-t border-slate-800 bg-[#070c18] flex flex-col gap-1 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <RefreshCw size={10} className="text-emerald-500 animate-spin-slow" />
          <span className="font-semibold tracking-wider text-slate-400">ÚLTIMA ATUALIZAÇÃO</span>
        </div>
        <p className="font-mono text-[11px] text-slate-300 pl-3.5">{formatLastUpdatedAt(lastUpdatedAt)}</p>
        <button
          type="button"
          onClick={() => setIsAuditOpen(true)}
          className="mt-2 inline-flex items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900/40 px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-slate-300 transition-colors hover:border-orange-500/50 hover:text-orange-300"
        >
          <ClipboardList size={11} />
          Auditoria
        </button>
      </div>

      {isAuditOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0b1329] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-white">Auditoria de Atualizações</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportAuditJson}
                  className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-cyan-300 transition-colors hover:bg-cyan-500/20"
                >
                  <Download size={11} />
                  Exportar JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportAuditExcel}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <Download size={11} />
                  Exportar Excel
                </button>
                <button
                  type="button"
                  onClick={() => setIsAuditOpen(false)}
                  className="rounded-md border border-slate-700 bg-slate-900/40 p-1.5 text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
                  aria-label="Fechar auditoria"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="border-b border-slate-800 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Módulo</span>
                <div className="relative min-w-[170px]">
                  <select
                    value={auditModuleFilter}
                    onChange={event => setAuditModuleFilter(event.target.value as 'Todos' | AuditModule)}
                    className="w-full appearance-none rounded-md border border-slate-700 bg-[#111b35] px-2 py-1 pr-7 text-xs font-semibold text-slate-200 outline-none transition-colors focus:border-orange-500/60"
                  >
                    <option value="Todos">Todos</option>
                    <option value="NFpg">NFpg</option>
                    <option value="Rfaturada">Rfaturada</option>
                    <option value="Custo Real">Custo Real</option>
                    <option value="Sistema">Sistema</option>
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
                <span className="rounded-md border border-slate-700 bg-slate-900/40 px-2 py-1 text-[10px] font-bold text-slate-300">
                  {filteredAuditEntries.length} evento(s)
                </span>
              </div>

              <div className="relative mt-2">
                <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={auditSearchTerm}
                  onChange={event => setAuditSearchTerm(event.target.value)}
                  placeholder="Buscar por data, janela, total baixado, descrição..."
                  className="w-full rounded-md border border-slate-700 bg-[#111b35] py-1.5 pl-7 pr-2 text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-500 focus:border-orange-500/60"
                />
              </div>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-4 py-3">
              {filteredAuditEntries.length === 0 ? (
                <p className="text-xs text-slate-400">Ainda não há eventos de auditoria registrados.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredAuditEntries.map(entry => (
                    <div key={entry.id} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-white">{entry.title}</p>
                          <span className="rounded border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-orange-300">
                            {entry.module}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">{formatLastUpdatedAt(entry.timestamp)}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{entry.description}</p>

                      {entry.details && entry.details.length > 0 ? (
                        <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                          {entry.details.map(detail => (
                            <div key={`${entry.id}-${detail.label}`} className="rounded border border-slate-800/80 bg-slate-900/30 px-2 py-1">
                              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{detail.label}</p>
                              <p className="mt-0.5 text-[11px] font-semibold text-slate-200 break-words">{detail.value}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
