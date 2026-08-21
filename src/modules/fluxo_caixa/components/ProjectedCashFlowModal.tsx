import React from 'react';
import { X, Download, Maximize2, Lock, Activity, Edit3 } from 'lucide-react';
import { ProjectedCashFlowData } from '../services/ProjectedCashFlowService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  data: ProjectedCashFlowData;
  companyName?: string;
  viewMode: 'Meses' | 'Semanas' | 'Dias';
  setViewMode: (mode: 'Meses' | 'Semanas' | 'Dias') => void;
  projectedMonth: string;
  setProjectedMonth: (month: string) => void;
  onOpenBalanceAdjustment?: () => void;
}

export default function ProjectedCashFlowModal({ isOpen, onClose, data, companyName = 'POTENCIAL', viewMode, setViewMode, projectedMonth, setProjectedMonth, onOpenBalanceAdjustment }: Props) {
  if (!isOpen) return null;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  const handleExport = () => {
    alert('Funcionalidade de exportação em desenvolvimento.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm transition-opacity">
      <div className="bg-[#0f172a] border border-slate-700/50 rounded-2xl w-[98vw] h-[95vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex flex-col">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-black text-white tracking-wider uppercase">DRE / FLUXO DE CAIXA PROJETADO</h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                {companyName}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium mt-1">Visão consolidada de Entradas e Saídas por categorias e períodos (Sienge API)</p>
          </div>
          <div className="flex items-center gap-3">
            {viewMode === 'Dias' && (
              <input
                type="month"
                value={projectedMonth}
                onChange={(e) => setProjectedMonth(e.target.value)}
                className="px-3 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-sm font-semibold outline-none focus:border-cyan-500 transition-colors"
              />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenBalanceAdjustment}
                className="flex items-center gap-2 bg-[#1e293b] hover:bg-slate-700/50 border border-slate-700 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 hover:text-white transition-all cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Ajustar Saldo
              </button>
              <select
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value as 'Meses' | 'Semanas' | 'Dias')}
                className="px-3 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-sm font-semibold outline-none focus:border-cyan-500 transition-colors"
              >
                <option value="Meses">Visão Anual (Mensal)</option>
                <option value="Dias">Visão Mensal (Diário)</option>
              </select>
            </div>
            <button 
              onClick={handleExport}
              className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-sm font-semibold transition-colors"
            >
              <Download className="w-4 h-4" /> Exportar Planilha
            </button>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors ml-2">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Spreadsheet Body */}
        <div className="flex-1 overflow-auto bg-[#0b1120] p-4 custom-scrollbar">
          <div className="min-w-max bg-slate-900/40 rounded-xl border border-slate-800 shadow-inner overflow-hidden">
            <table className="w-full text-sm text-left border-collapse">
              
              {/* Table Head */}
              <thead className="bg-[#1e293b] sticky top-0 z-20 shadow-md">
                <tr>
                  <th className="px-2 py-3 font-bold text-slate-300 border-b border-r border-slate-700 bg-[#1e293b] sticky left-0 z-30 min-w-[220px]">
                    CATEGORIAS / PERÍODO
                  </th>
                  {data.periods.map(period => (
                    <th key={period} className="px-2 py-3 font-bold text-center text-slate-200 border-b border-r border-slate-700 min-w-[110px]">
                      {period}
                    </th>
                  ))}
                  <th className="px-2 py-3 font-black text-right text-cyan-400 border-b border-slate-700 min-w-[120px] bg-[#1e293b]/90">
                    TOTAL GERAL
                  </th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {data.rows.map((row, idx) => {
                  if (row.isHeader) {
                    return (
                      <tr key={idx} className="bg-slate-800/80">
                        <td className="px-2 py-3 font-black text-white border-r border-slate-700 sticky left-0 bg-slate-800/80 z-10 flex items-center gap-2">
                          {row.type === 'ENTRADA' ? <div className="w-2 h-2 rounded-full bg-emerald-500" /> : <div className="w-2 h-2 rounded-full bg-rose-500" />}
                          {row.label}
                        </td>
                        {data.periods.map(p => <td key={p} className="px-2 py-3 border-r border-slate-700"></td>)}
                        <td className="px-2 py-3"></td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={idx} className="hover:bg-slate-800/30 transition-colors group">
                      <td className="px-2 py-2 font-medium border-r border-slate-700 sticky left-0 bg-[#0b1120] group-hover:bg-slate-800/80 z-10 pl-8">
                        {row.label}
                      </td>
                      {data.periods.map(period => {
                        const val = row.values[period] || 0;
                        return (
                          <td key={period} className={`px-2 py-2 text-right border-r border-slate-700/50 font-mono text-xs ${val === 0 ? 'text-slate-600' : 'text-slate-300'}`}>
                            {val === 0 ? '-' : formatCurrency(val)}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-right font-black font-mono text-xs border-l border-slate-700 bg-slate-900/30">
                        {formatCurrency(row.total)}
                      </td>
                    </tr>
                  );
                })}

                {/* Subtotals & Totals Row */}
                <tr className="bg-[#1e293b]/60 border-t-2 border-slate-700">
                  <td className="px-2 py-3 font-black text-emerald-400 border-r border-slate-700 sticky left-0 bg-[#1e293b] z-10">
                    TOTAL DE ENTRADAS
                  </td>
                  {data.periods.map(p => (
                    <td key={p} className="px-2 py-3 text-right font-black text-emerald-400 border-r border-slate-700 font-mono text-xs">
                      {formatCurrency(data.totalEntradas[p] || 0)}
                    </td>
                  ))}
                  <td className="px-2 py-3 text-right font-black text-emerald-400 font-mono text-sm bg-slate-800">
                    {formatCurrency(Object.values(data.totalEntradas).reduce((a, b) => a + b, 0))}
                  </td>
                </tr>

                <tr className="bg-[#1e293b]/60 border-b-2 border-slate-700">
                  <td className="px-2 py-3 font-black text-rose-400 border-r border-slate-700 sticky left-0 bg-[#1e293b] z-10">
                    TOTAL DE SAÍDAS
                  </td>
                  {data.periods.map(p => (
                    <td key={p} className="px-2 py-3 text-right font-black text-rose-400 border-r border-slate-700 font-mono text-xs">
                      {formatCurrency(data.totalSaidas[p] || 0)}
                    </td>
                  ))}
                  <td className="px-2 py-3 text-right font-black text-rose-400 font-mono text-sm bg-slate-800">
                    {formatCurrency(Object.values(data.totalSaidas).reduce((a, b) => a + b, 0))}
                  </td>
                </tr>

                {/* Resultado */}
                <tr className="bg-slate-800 shadow-[inset_0_2px_10px_rgba(0,0,0,0.3)]">
                  <td className="px-2 py-4 font-black text-white border-r border-slate-700 sticky left-0 bg-slate-800 z-10 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    GERAÇÃO DE CAIXA (MÊS)
                  </td>
                  {data.periods.map(p => {
                    const res = data.resultado[p] || 0;
                    return (
                      <td key={p} className={`px-2 py-4 text-right font-black border-r border-slate-700 font-mono text-sm ${res < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {formatCurrency(res)}
                      </td>
                    );
                  })}
                  <td className="px-2 py-4 text-right font-black text-cyan-400 font-mono text-sm bg-slate-900/50">
                    {formatCurrency(Object.values(data.resultado).reduce((a, b) => a + b, 0))}
                  </td>
                </tr>

                {/* Acumulado */}
                <tr className="bg-slate-900/90 border-t border-slate-700">
                  <td className="px-2 py-4 font-black text-white border-r border-slate-700 sticky left-0 bg-slate-900 z-10 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-blue-400" />
                    SALDO ACUMULADO
                  </td>
                  {data.periods.map(p => {
                    const ac = data.saldoAcumulado[p] || 0;
                    return (
                      <td key={p} className={`px-2 py-4 text-right font-black border-r border-slate-700 font-mono text-sm ${ac < 0 ? 'text-rose-400' : 'text-blue-400'}`}>
                        {formatCurrency(ac)}
                      </td>
                    );
                  })}
                  <td className="px-2 py-4 text-right font-black text-blue-400 font-mono text-sm bg-[#0b1120]">
                    -
                  </td>
                </tr>

              </tbody>
            </table>
          </div>
        </div>
        
        {/* Footer */}
        <div className="bg-slate-900 px-6 py-3 border-t border-slate-800 flex justify-between items-center text-xs text-slate-500 font-medium">
          <div>* Os valores projetados levam em consideração as parcelas em aberto no contas a receber e contas a pagar do Sienge.</div>
          <div>Dashboard Dinâmica de Potência © 2026</div>
        </div>

      </div>
    </div>
  );
}
