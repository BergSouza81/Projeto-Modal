import React, { useState, useEffect } from 'react';
import { 
  Wallet, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Activity, 
  RefreshCw,
  Calendar,
  TrendingDown,
  TrendingUp,
  Download,
  AlertTriangle,
  Lock,
  Plus,
  Minus,
  Equal
} from 'lucide-react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar,
  Cell,
  AreaChart,
  Area,
  ComposedChart,
  Legend,
  PieChart,
  Pie,
  Line
} from 'recharts';
import { format, parseISO, startOfWeek, endOfWeek, subWeeks, startOfMonth, endOfMonth, subMonths, addMonths, addWeeks, startOfQuarter, startOfYear, subDays } from 'date-fns';
import { Download as DownloadIcon } from 'lucide-react';

import { SiengeBancoSnapshot } from '../../../bancoData';
import { FilterState } from '../../../types';
import { buildCashFlowData } from '../services/fluxoCaixaService';
import CaixaTab from './CaixaTab';
import { buildProjectedCashFlow } from '../services/ProjectedCashFlowService';
import ProjectedCashFlowModal from './ProjectedCashFlowModal';

const GlassCard = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => (
  <div className={`bg-[#0f172a]/80 backdrop-blur-md border border-slate-700/50 rounded-xl shadow-lg ${className}`}>
    {children}
  </div>
);

export default function CashFlowDashboard({ 
  snapshot, 
  onRefresh, 
  isRefreshing,
  filters,
  dateRange,
  setDateRange,
  onOpenBalanceAdjustment,
}: { 
  snapshot?: SiengeBancoSnapshot | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  filters?: FilterState;
  dateRange: { startDate: string, endDate: string };
  setDateRange?: (range: { startDate: string, endDate: string }) => void;
  onOpenBalanceAdjustment?: () => void;
}) {
      const [selectedMonth, setSelectedMonth] = useState('Julho 2026');
  const [activeTab, setActiveTab] = useState('Geral');
  const [activePreset, setActivePreset] = useState('Mês Atual');
  const [isProjectedModalOpen, setProjectedModalOpen] = useState(false);
  const [projectedViewMode, setProjectedViewMode] = useState<'Meses' | 'Semanas' | 'Dias'>('Meses');
  const [projectedMonth, setProjectedMonth] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  
  const isDailyView = ['Hoje', 'Ontem'].includes(activePreset);
  const isWeeklyView = ['Últimos 7 dias', 'Semana Atual', 'Semana Passada', 'Próxima Semana'].includes(activePreset);
  const isMonthlyView = ['Mês Atual', 'Mês Anterior', 'Próximo Mês', 'Trimestre', 'Semestre'].includes(activePreset);
  const isMacroView = ['Ano'].includes(activePreset);

  React.useEffect(() => {
    setProjectedViewMode(isMonthlyView || isMacroView ? 'Meses' : isWeeklyView ? 'Semanas' : 'Dias');
  }, [isMonthlyView, isMacroView, isWeeklyView]);
  

  const handlePresetClick = (preset: string) => {
    setActivePreset(preset);
    if (!setDateRange) return;
    const today = new Date();
    let start = today;
    let end = today;

    switch (preset) {
      case 'Hoje': break;
      case 'Ontem': start = subDays(today, 1); end = start; break;
      case 'Últimos 7 dias': start = subDays(today, 6); break;
      case 'Semana Atual': start = startOfWeek(today); end = endOfWeek(today); break;
      case 'Semana Passada': start = startOfWeek(subWeeks(today, 1)); end = endOfWeek(subWeeks(today, 1)); break;
      case 'Próxima Semana': start = startOfWeek(addWeeks(today, 1)); end = endOfWeek(addWeeks(today, 1)); break;
      case 'Mês Atual': start = startOfMonth(today); end = endOfMonth(today); break;
      case 'Mês Anterior': start = startOfMonth(subMonths(today, 1)); end = endOfMonth(subMonths(today, 1)); break;
      case 'Próximo Mês': start = startOfMonth(addMonths(today, 1)); end = endOfMonth(addMonths(today, 1)); break;
      case 'Trimestre': start = startOfQuarter(today); break;
      case 'Semestre': start = startOfMonth(subMonths(today, 5)); break;
      case 'Ano': start = startOfYear(today); break;
    }

    setDateRange({
      startDate: format(start, 'yyyy-MM-dd'),
      endDate: format(end, 'yyyy-MM-dd')
    });
  };

  const handleDownload = (label: string) => {
    alert(`Baixando relatório: ${label}`);
  };



  // Build Cash Flow Dashboard Data directly from the Sienge snapshot
  const dashboardData = React.useMemo(() => buildCashFlowData(snapshot || null, dateRange.startDate, dateRange.endDate, filters), [snapshot, dateRange.startDate, dateRange.endDate, filters]);
  const { newKpis, dailyTable, weeklyTable, monthlyTable, passadoFuturoChart, projecao90dChart, aging, indicadores } = dashboardData;

  const empresaNome = (filters?.empresa && filters.empresa !== 'Todas' && filters.empresa !== 'Todas as Empresas') ? filters.empresa : 'POTENCIAL';
  const obraNome = (filters?.obra && filters.obra !== 'Todas' && filters.obra !== 'Todas as Obras') ? filters.obra : 'POTENCIAL';

  let periodLabel = '';
  if (dateRange?.startDate && dateRange?.endDate) {
    try {
      periodLabel = `${format(parseISO(dateRange.startDate), 'dd/MM/yyyy')} a ${format(parseISO(dateRange.endDate), 'dd/MM/yyyy')}`;
    } catch(e) {}
  }

  return (
    <div className="flex-1 bg-gradient-to-br from-[#0b1120] via-[#0f172a] to-[#0b1120] text-slate-100 p-6 font-sans overflow-auto">
      
      {/* Header */}
            <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <h1 className="text-3xl font-extrabold tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500 uppercase">
              {empresaNome}
            </h1>
            <span className="text-sm text-slate-400 font-semibold tracking-wider uppercase mt-1">
              {obraNome}
            </span>
          </div>
          <div className="h-6 w-px bg-slate-700"></div>
          <h2 className="text-lg text-slate-400 font-semibold tracking-wider">FLUXO DE CAIXA</h2>
        </div>
        
        <div className="flex bg-[#0f172a] rounded-lg p-1 border border-slate-700/50">
          <button 
            onClick={() => setActiveTab('Geral')}
            className={`px-6 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'Geral' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-slate-200'}`}
          >
            GERAL
          </button>
          <button 
            onClick={() => setActiveTab('Caixa')}
            className={`px-6 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'Caixa' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-slate-200'}`}
          >
            CAIXA
          </button>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setProjectedModalOpen(true)}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-4 py-1.5 text-sm font-bold text-slate-300 transition-colors"
          >
            RELATÓRIO DRE/PROJETADO
          </button>
          <button 
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 border border-transparent rounded-lg px-4 py-1.5 text-sm font-bold transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 text-white ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'ATUALIZANDO...' : 'ATUALIZAR'}
          </button>
        </div>
      </div>

            {activeTab === 'Geral' ? (
        <div className="flex flex-col gap-6 w-full text-slate-200">
          
          {/* Header Title & Date Presets */}
          <div className="flex flex-col gap-4 mb-2">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Visão Geral do Fluxo de Caixa</h2>
              <p className="text-sm text-slate-400 mt-1 font-medium">Acompanhe a saúde financeira da empresa em diferentes períodos</p>
            </div>
            
            {/* Presets Row */}
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {['Hoje', 'Ontem', 'Últimos 7 dias', 'Semana Atual', 'Semana Passada', 'Próxima Semana', 'Mês Atual', 'Mês Anterior', 'Próximo Mês', 'Trimestre', 'Semestre', 'Ano'].map((preset) => (
                <button 
                  key={preset}
                  onClick={() => handlePresetClick(preset)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${activePreset === preset ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50 hover:text-white'}`}
                >
                  {preset}
                </button>
              ))}
              <button className="px-3 py-1.5 text-xs font-semibold rounded-md border bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50 flex items-center gap-2 ml-auto">
                Personalizado <Calendar className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 6 KPIs Grid */}
          <div className="grid grid-cols-3 gap-4">
            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-emerald-500/20 flex items-center justify-center"><Download className="w-4 h-4 text-emerald-400 rotate-180" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Entradas Previstas</span>
                <button onClick={() => handleDownload('Entradas Previstas')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-emerald-400 mb-1">{newKpis.entradasPrevistas}</div>
              <div className="text-xs text-slate-500 font-medium">Total de recebimentos</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>

            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-rose-500/20 flex items-center justify-center"><Download className="w-4 h-4 text-rose-400" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Saídas Previstas</span>
                <button onClick={() => handleDownload('Saídas Previstas')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-rose-400 mb-1">{newKpis.saidasPrevistas}</div>
              <div className="text-xs text-slate-500 font-medium">Total de pagamentos</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>

            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center"><Activity className="w-4 h-4 text-blue-400" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Saldo Previsto</span>
                <button onClick={() => handleDownload('Saldo Previsto')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-blue-400 mb-1">{newKpis.saldoPrevisto}</div>
              <div className="text-xs text-slate-500 font-medium">Saldo projetado para o período</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>
            
            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-emerald-500/20 flex items-center justify-center"><Lock className="w-4 h-4 text-emerald-400" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Recebimentos Hoje</span>
                <button onClick={() => handleDownload('Recebimentos Hoje')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-emerald-400 mb-1">{newKpis.recebimentosHoje}</div>
              <div className="text-xs text-slate-500 font-medium">Entradas realizadas hoje</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>

            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-rose-500/20 flex items-center justify-center"><Lock className="w-4 h-4 text-rose-400" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Pagamentos Hoje</span>
                <button onClick={() => handleDownload('Pagamentos Hoje')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-rose-400 mb-1">{newKpis.pagamentosHoje}</div>
              <div className="text-xs text-slate-500 font-medium">Saídas realizadas hoje</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>

            <GlassCard className="p-4 flex flex-col justify-between hover:border-slate-500 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center"><Wallet className="w-4 h-4 text-blue-400" /></div>
                <span className="text-xs font-bold text-slate-400 tracking-wider uppercase">Saldo Disponível</span>
                <button onClick={() => handleDownload('Saldo Disponível')} className="ml-auto text-slate-500 hover:text-cyan-400 transition-colors" title="Baixar relatório"><DownloadIcon className="w-4 h-4" /></button>
              </div>
              <div className="text-2xl font-black text-blue-400 mb-1">{newKpis.saldoDisponivel}</div>
              <div className="text-xs text-slate-500 font-medium">Saldo disponível atual</div>
              {periodLabel && <div className="text-[10px] text-slate-500/70 mt-1">{periodLabel}</div>}
            </GlassCard>
          </div>

          {/* Dynamic Tables Grid */}
          <div className="grid grid-cols-12 gap-6">
            {/* Daily Table */}
            {!isMacroView && (
            <GlassCard className={`p-5 flex flex-col ${isDailyView ? 'col-span-12' : isWeeklyView ? 'col-span-8' : 'col-span-4'}`}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-slate-200">Fluxo de Caixa Diário</h3>
                <button onClick={() => handleDownload('Fluxo de Caixa Diário')} className="ml-auto mr-2 text-slate-500 hover:text-cyan-400 transition-colors bg-slate-800 p-1 rounded border border-slate-700" title="Baixar planilha"><DownloadIcon className="w-3.5 h-3.5" /></button>
                <span className="text-[10px] text-slate-500">{dateRange.startDate ? format(parseISO(dateRange.startDate), 'dd/MM/yyyy') : ''} até {dateRange.endDate ? format(parseISO(dateRange.endDate), 'dd/MM/yyyy') : ''}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-700/50">
                    <tr>
                      <th className="py-2 text-slate-400 font-semibold">Data</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Entradas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saídas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saldo do Dia (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saldo Acumulado (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {dailyTable.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-800/30">
                        <td className="py-2.5 font-medium text-slate-300">{row.data}</td>
                        <td className="py-2.5 text-right font-mono">{row.entradas === 0 ? '0,00' : row.entradas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono">{row.saidas === 0 ? '0,00' : row.saidas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className={`py-2.5 text-right font-mono ${row.saldoDia < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{row.saldoDia === 0 ? '0,00' : row.saldoDia.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.saldoAcumulado === 0 ? '0,00' : row.saldoAcumulado.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-700 font-bold">
                      <td className="py-3 text-slate-200">Total do Período</td>
                      <td className="py-3 text-right">{weeklyTable.reduce((acc, curr) => acc + curr.entradas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.reduce((acc, curr) => acc + curr.saidas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className={`py-3 text-right ${weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.length > 0 ? weeklyTable[weeklyTable.length - 1].saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '0,00'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </GlassCard>
            )}

            {/* Weekly Table */}
            {(isWeeklyView || isMonthlyView) && (
            <GlassCard className={`p-5 flex flex-col ${isWeeklyView ? 'col-span-4' : 'col-span-4'}`}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-slate-200">Fluxo de Caixa Semanal</h3>
                <button onClick={() => handleDownload('Fluxo de Caixa Semanal')} className="ml-auto mr-2 text-slate-500 hover:text-cyan-400 transition-colors bg-slate-800 p-1 rounded border border-slate-700" title="Baixar planilha"><DownloadIcon className="w-3.5 h-3.5" /></button>
                <span className="text-[10px] text-slate-500">{dateRange.startDate ? format(parseISO(dateRange.startDate), 'dd/MM/yyyy') : ''} até {dateRange.endDate ? format(parseISO(dateRange.endDate), 'dd/MM/yyyy') : ''}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-700/50">
                    <tr>
                      <th className="py-2 text-slate-400 font-semibold">Semana</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Entradas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saídas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Resultado (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saldo (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {weeklyTable.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-800/30">
                        <td className="py-2.5 font-medium text-slate-300">{row.semana}</td>
                        <td className="py-2.5 text-right font-mono">{row.entradas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono">{row.saidas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className={`py-2.5 text-right font-mono ${row.resultado < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{row.resultado.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-700 font-bold">
                      <td className="py-3 text-slate-200">Total do Período</td>
                      <td className="py-3 text-right">{weeklyTable.reduce((acc, curr) => acc + curr.entradas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.reduce((acc, curr) => acc + curr.saidas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className={`py-3 text-right ${weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.length > 0 ? weeklyTable[weeklyTable.length - 1].saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '0,00'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </GlassCard>
            )}

            {/* Monthly Table */}
            {(isMonthlyView || isMacroView) && (
            <GlassCard className={`p-5 flex flex-col ${isMacroView ? 'col-span-12' : 'col-span-4'}`}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-slate-200">Fluxo de Caixa Mensal</h3>
                <button onClick={() => handleDownload('Fluxo de Caixa Mensal')} className="ml-auto mr-2 text-slate-500 hover:text-cyan-400 transition-colors bg-slate-800 p-1 rounded border border-slate-700" title="Baixar planilha"><DownloadIcon className="w-3.5 h-3.5" /></button>
                <span className="text-[10px] text-slate-500 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">{dateRange.startDate ? parseISO(dateRange.startDate).getFullYear() : '2024'} ▼</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-700/50">
                    <tr>
                      <th className="py-2 text-slate-400 font-semibold">Mês</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Entradas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saídas (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Resultado (R$)</th>
                      <th className="py-2 text-right text-slate-400 font-semibold">Saldo (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {monthlyTable.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-800/30">
                        <td className="py-2.5 font-medium text-slate-300">{row.mes}</td>
                        <td className="py-2.5 text-right font-mono">{row.entradas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono">{row.saidas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className={`py-2.5 text-right font-mono ${row.resultado < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{row.resultado.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-700 font-bold">
                      <td className="py-3 text-slate-200">Total do Ano</td>
                      <td className="py-3 text-right">{monthlyTable.reduce((acc, curr) => acc + curr.entradas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{monthlyTable.reduce((acc, curr) => acc + curr.saidas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className={`py-3 text-right ${monthlyTable.reduce((acc, curr) => acc + curr.resultado, 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{monthlyTable.reduce((acc, curr) => acc + curr.resultado, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{monthlyTable.length > 0 ? monthlyTable[monthlyTable.length - 1].saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '0,00'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </GlassCard>
            )}
          </div>

          {/* Charts and Aging Grid */}
          {!isDailyView && (
          <div className="grid grid-cols-12 gap-6">
            
            {/* Passado x Presente x Futuro */}
            {(isMonthlyView || isMacroView) && (
            <GlassCard className={`p-5 ${isMacroView ? 'col-span-8' : 'col-span-5'}`}>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-sm font-bold text-slate-200">Fluxo de Caixa: Passado x Presente x Futuro</h3>
              </div>
              
              <div className="flex justify-between text-xs font-semibold text-slate-400 border-b border-slate-700/50 pb-2 mb-4">
                <div className="text-center w-1/3 border-r border-slate-700/50">PASSADO (Realizado)</div>
                <div className="text-center w-1/3 border-r border-slate-700/50">PRESENTE (Mês Atual)</div>
                <div className="text-center w-1/3">FUTURO (Previsto)</div>
              </div>

              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={passadoFuturoChart} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="period" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${val/1000} mil`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', border: '1px solid #334155', borderRadius: '8px' }} 
                    />
                    <Bar dataKey="entradas" fill="#10b981" radius={[2, 2, 0, 0]} name="Entradas" />
                    <Bar dataKey="saidas" fill="#ef4444" radius={[2, 2, 0, 0]} name="Saídas" />
                    <Line type="monotone" dataKey="saldo" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4, fill: '#3b82f6' }} name="Saldo" />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
            )}

            {/* Projeção de Caixa (90 dias) */}
            {(isWeeklyView || isMonthlyView) && (
            <GlassCard className={`p-5 ${isWeeklyView ? 'col-span-8' : 'col-span-4'}`}>
              <h3 className="text-sm font-bold text-slate-200 mb-6">Projeção de Caixa (Próximos 90 dias)</h3>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={projecao90dChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorSaldo" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="day" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${(val/1000000).toFixed(1)} mi`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', border: '1px solid #334155', borderRadius: '8px' }} 
                    />
                    <Area type="monotone" dataKey="saldo" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorSaldo)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
            )}

            {/* Aging Financeiro */}
            <div className={`flex flex-col gap-4 ${(isMacroView || isWeeklyView) ? 'col-span-4' : 'col-span-3'}`}>
              <GlassCard className="p-5 flex-1">
                <h3 className="text-sm font-bold text-slate-200 mb-4">Aging Financeiro</h3>
                
                <div className="mb-5">
                  <h4 className="text-xs font-bold text-slate-400 mb-2">Contas a Receber</h4>
                  <div className="grid grid-cols-5 gap-1.5">
                    <div className="bg-rose-500/10 border border-rose-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-rose-500 mb-1">Vencidas</div>
                      <div className="text-[10px] font-black text-rose-400">R$ {(aging.receber.vencidas/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-orange-500/10 border border-orange-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-orange-500 mb-1">0-30 dias</div>
                      <div className="text-[10px] font-black text-orange-400">R$ {(aging.receber.d30/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-amber-500 mb-1">31-60 dias</div>
                      <div className="text-[10px] font-black text-amber-400">R$ {(aging.receber.d60/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-blue-500 mb-1">61-90 dias</div>
                      <div className="text-[10px] font-black text-blue-400">R$ {(aging.receber.d90/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-purple-500/10 border border-purple-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-purple-500 mb-1">+90 dias</div>
                      <div className="text-[10px] font-black text-purple-400">R$ {(aging.receber.d90plus/1000).toFixed(0)}k</div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-400 mb-2">Contas a Pagar</h4>
                  <div className="grid grid-cols-5 gap-1.5">
                    <div className="bg-rose-500/10 border border-rose-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-rose-500 mb-1">Vencidas</div>
                      <div className="text-[10px] font-black text-rose-400">R$ {(aging.pagar.vencidas/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-orange-500/10 border border-orange-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-orange-500 mb-1">0-30 dias</div>
                      <div className="text-[10px] font-black text-orange-400">R$ {(aging.pagar.d30/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-amber-500 mb-1">31-60 dias</div>
                      <div className="text-[10px] font-black text-amber-400">R$ {(aging.pagar.d60/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-blue-500 mb-1">61-90 dias</div>
                      <div className="text-[10px] font-black text-blue-400">R$ {(aging.pagar.d90/1000).toFixed(0)}k</div>
                    </div>
                    <div className="bg-purple-500/10 border border-purple-500/20 rounded-md p-1.5 text-center flex flex-col items-center justify-center">
                      <div className="text-[9px] font-bold text-purple-500 mb-1">+90 dias</div>
                      <div className="text-[10px] font-black text-purple-400">R$ {(aging.pagar.d90plus/1000).toFixed(0)}k</div>
                    </div>
                  </div>
                </div>
              </GlassCard>
            </div>
          </div>
          )}

          {/* Bottom Indicators Row */}
          <div className="grid grid-cols-12 gap-6 pb-6">
            
            {/* Regime de Caixa Equation */}
            <GlassCard className="col-span-5 p-5">
              <h3 className="text-sm font-bold text-slate-200 mb-4">Regime de Caixa</h3>
              <div className="flex items-center justify-between text-center mt-2 px-2">
                <div>
                  <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center mx-auto mb-2"><Wallet className="w-4 h-4 text-blue-400" /></div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Saldo Inicial</div>
                  <div className="text-xs font-black text-blue-400">R$ 2.540.000</div>
                </div>
                
                <Plus className="w-4 h-4 text-slate-500" />
                
                <div>
                  <div className="w-8 h-8 rounded bg-emerald-500/20 flex items-center justify-center mx-auto mb-2"><Download className="w-4 h-4 text-emerald-400 rotate-180" /></div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Recebimentos</div>
                  <div className="text-xs font-black text-emerald-400">R$ 580.000</div>
                </div>
                
                <Minus className="w-4 h-4 text-slate-500" />
                
                <div>
                  <div className="w-8 h-8 rounded bg-rose-500/20 flex items-center justify-center mx-auto mb-2"><Download className="w-4 h-4 text-rose-400" /></div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Pagamentos</div>
                  <div className="text-xs font-black text-rose-400">R$ 430.000</div>
                </div>
                
                <Equal className="w-4 h-4 text-slate-500" />
                
                <div>
                  <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center mx-auto mb-2"><Activity className="w-4 h-4 text-blue-400" /></div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Resultado</div>
                  <div className="text-xs font-black text-blue-400">R$ 150.000</div>
                </div>
                
                <Equal className="w-4 h-4 text-slate-500" />
                
                <div>
                  <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center mx-auto mb-2 border border-slate-700"><Wallet className="w-4 h-4 text-slate-200" /></div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Saldo Final</div>
                  <div className="text-sm font-black text-white">R$ 2.690.000</div>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="col-span-2 p-5 flex flex-col items-center justify-center border-orange-500/30">
              <div className="text-xs font-bold text-slate-400 mb-2">Necessidade de Caixa</div>
              <div className="text-2xl font-black text-orange-400">R$ -150.000</div>
            </GlassCard>

            <GlassCard className="col-span-5 p-5">
              <h3 className="text-sm font-bold text-slate-200 mb-4">Indicadores Principais</h3>
              <div className="flex justify-between items-center text-center mt-3">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Liquidez Corrente</div>
                  <div className="text-sm font-black text-emerald-400">{indicadores.liquidezCorrente}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Disponibilidade</div>
                  <div className="text-sm font-black text-blue-400">{indicadores.disponibilidade}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Saldo Médio</div>
                  <div className="text-sm font-black text-purple-400">{indicadores.saldoMedio}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Burn Rate (Mês)</div>
                  <div className="text-sm font-black text-rose-400">{indicadores.burnRate}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1">Runway Financeiro</div>
                  <div className="text-sm font-black text-emerald-400">{indicadores.runway}</div>
                </div>
              </div>
            </GlassCard>
            
          </div>
        </div>
      ) : (
        <CaixaTab data={dashboardData as any} dateRange={dateRange} />
      )}

      {isProjectedModalOpen && (() => {
        let modalStartDate = dateRange?.startDate;
        let modalEndDate = dateRange?.endDate;

        if (projectedViewMode === 'Dias' && projectedMonth) {
          const [year, month] = projectedMonth.split('-').map(Number);
          modalStartDate = new Date(year, month - 1, 1).toISOString();
          modalEndDate = new Date(year, month, 0).toISOString();
        }

        return (
          <ProjectedCashFlowModal
            isOpen={isProjectedModalOpen}
            onClose={() => setProjectedModalOpen(false)}
            data={buildProjectedCashFlow(snapshot, modalStartDate, modalEndDate, projectedViewMode, filters)}
            companyName={obraNome !== 'POTENCIAL' ? obraNome : empresaNome}
            viewMode={projectedViewMode}
            setViewMode={setProjectedViewMode}
            projectedMonth={projectedMonth}
            setProjectedMonth={setProjectedMonth}
            onOpenBalanceAdjustment={onOpenBalanceAdjustment}
          />
        );
      })()}
    </div>
  );
}
