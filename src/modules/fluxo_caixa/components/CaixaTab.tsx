import React from 'react';
import { 
  Building2, 
  Wallet, 
  ArrowUpCircle, 
  ArrowDownCircle,
  Repeat
} from 'lucide-react';
import { CashFlowData } from '../services/fluxoCaixaService';
import { format, parseISO } from 'date-fns';

const GlassCard = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => (
  <div className={`bg-[#0f172a]/80 backdrop-blur-md border border-slate-700/50 rounded-xl shadow-lg ${className}`}>
    {children}
  </div>
);

export default function CaixaTab({ data, dateRange }: { data: CashFlowData, dateRange?: { startDate: string, endDate: string } }) {
  const { porPeriodoData, acumuladoDiaData, caixaKpis } = data;

  let periodLabel = '';
  if (dateRange?.startDate && dateRange?.endDate) {
    try {
      periodLabel = `${format(parseISO(dateRange.startDate), 'dd/MM/yyyy')} a ${format(parseISO(dateRange.endDate), 'dd/MM/yyyy')}`;
    } catch(e) {}
  }

  return (
    <div className="space-y-6 mt-6">
      
      {/* KPIs da aba Caixa */}
      <div className="grid grid-cols-4 gap-4">
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="p-3 bg-cyan-500/20 rounded-lg">
            <ArrowUpCircle className="w-8 h-8 text-cyan-400" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1">Total Previsto Receber</div>
            <div className="text-xl font-black text-cyan-400">R$ {caixaKpis.totalPrevistoReceber}</div>
            {periodLabel && <div className="text-[10px] text-slate-500 mt-0.5">{periodLabel}</div>}
          </div>
        </GlassCard>
        
        <GlassCard className="p-5 flex items-center gap-4">
          <div className="p-3 bg-rose-500/20 rounded-lg">
            <ArrowDownCircle className="w-8 h-8 text-rose-400" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1">Total Previsto Gastar</div>
            <div className="text-xl font-black text-rose-400">R$ {caixaKpis.totalPrevistoGastar}</div>
            {periodLabel && <div className="text-[10px] text-slate-500 mt-0.5">{periodLabel}</div>}
          </div>
        </GlassCard>

        <GlassCard className="p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-500/20 rounded-lg">
            <Wallet className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1">Saldo Projetado Final</div>
            <div className="text-xl font-black text-blue-400">R$ {caixaKpis.saldoProjetado}</div>
            {periodLabel && <div className="text-[10px] text-slate-500 mt-0.5">{periodLabel}</div>}
          </div>
        </GlassCard>

        <GlassCard className="p-5 flex items-center gap-4 border-amber-500/30">
          <div className="p-3 bg-amber-500/20 rounded-lg">
            <Repeat className="w-8 h-8 text-amber-400" />
          </div>
          <div>
            <div className="text-[10px] text-amber-400/70 uppercase tracking-widest font-bold mb-1">Gastos Recorrentes</div>
            <div className="text-xl font-black text-amber-400">R$ {caixaKpis.totalGastosRecorrentes}</div>
            {periodLabel && <div className="text-[10px] text-amber-400/40 mt-0.5">{periodLabel}</div>}
          </div>
        </GlassCard>
      </div>

      {/* Tabela: Por Período */}
      <GlassCard className="overflow-hidden">
        <div className="p-5 border-b border-slate-700/50">
          <h3 className="text-sm font-bold uppercase tracking-widest text-slate-200">Previsão por Centro de Custo no Período</h3>
          <p className="text-xs text-slate-400 mt-1">Valores projetados de contas a pagar e a receber para cada obra/centro de custo</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-slate-800/50 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-700/50">
              <tr>
                <th className="py-4 px-6">Período</th>
                <th className="py-4 px-6">Centro de Custo</th>
                <th className="py-4 px-6">Banco Principal</th>
                <th className="py-4 px-6 text-right">Prev. Receber</th>
                <th className="py-4 px-6 text-right">Prev. Gastar</th>
                <th className="py-4 px-6 text-right">Saldo Previsto</th>
                <th className="py-4 px-6 text-right text-amber-400/80">Gastos Recorrentes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {porPeriodoData?.map((row, i) => (
                <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-4 px-6 text-xs text-slate-300 font-mono">{row.periodo}</td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-slate-200">{row.centroCusto}</span>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-slate-300">{row.banco}</td>
                  <td className="py-4 px-6 font-bold text-cyan-400 text-right">R$ {row.previstoReceber}</td>
                  <td className="py-4 px-6 font-bold text-rose-400 text-right">R$ {row.previstoGastar}</td>
                  <td className={`py-4 px-6 font-bold text-right ${row.saldoPrevisto.includes('-') ? 'text-red-500' : 'text-emerald-400'}`}>
                    R$ {row.saldoPrevisto}
                  </td>
                  <td className="py-4 px-6 font-semibold text-amber-400/90 text-right">R$ {row.gastosRecorrentes}</td>
                </tr>
              ))}
              {(!porPeriodoData || porPeriodoData.length === 0) && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">Nenhum dado encontrado para o período.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Tabela: Acumulado por Dia */}
      <GlassCard className="overflow-hidden">
        <div className="p-5 border-b border-slate-700/50">
          <h3 className="text-sm font-bold uppercase tracking-widest text-slate-200">Fluxo Diário Acumulado</h3>
          <p className="text-xs text-slate-400 mt-1">Projeção diária consolidada (saldo anterior + entradas - saídas = saldo final)</p>
        </div>
        <div className="overflow-auto max-h-[600px] custom-scrollbar">
          <table className="w-full text-sm text-left relative">
            <thead className="bg-slate-800/90 backdrop-blur-sm text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-slate-700/50 sticky top-0 z-10">
              <tr>
                <th className="py-4 px-6">Data</th>
                <th className="py-4 px-6 text-right">Saldo Anterior</th>
                <th className="py-4 px-6 text-right">Entradas Dia</th>
                <th className="py-4 px-6 text-right">Saídas Dia</th>
                <th className="py-4 px-6 text-right">Saldo Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {acumuladoDiaData?.map((row, i) => (
                <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-4 px-6 font-mono text-slate-300">{row.data}</td>
                  <td className="py-4 px-6 font-bold text-slate-300 text-right">{row.saldoAnterior}</td>
                  <td className="py-4 px-6 font-bold text-cyan-400 text-right">{row.entradasDia}</td>
                  <td className="py-4 px-6 font-bold text-rose-400 text-right">{row.saidasDia}</td>
                  <td className={`py-4 px-6 font-bold text-right ${row.saldoFinal.includes('-') ? 'text-red-500' : 'text-emerald-400'}`}>
                    {row.saldoFinal}
                  </td>
                </tr>
              ))}
              {(!acumuladoDiaData || acumuladoDiaData.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">Nenhum dado diário encontrado para o período.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

    </div>
  );
}
