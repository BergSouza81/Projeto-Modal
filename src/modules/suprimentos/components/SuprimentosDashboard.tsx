import React, { useMemo, useEffect, useState } from 'react';
import { Download, ClipboardPlus, Calendar, Clock, AlertTriangle, FileX, Package, TrendingUp } from 'lucide-react';
import { calculateWeeklyReportMetrics } from '../services/weeklyReportCalculator';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';

interface SuprimentosDashboardProps {
  suprimentosData?: any; // kept for compatibility in App.tsx just in case
  dateRange?: { startDate: string; endDate: string };
  setIsWeeklyReportModalOpen: (v: boolean) => void;
  setIsPurchaseRequestOpen: (v: boolean) => void;
  setIsSavedPurchaseRequestsOpen: (v: boolean) => void;
}

export function SuprimentosDashboard({
  dateRange,
  setIsWeeklyReportModalOpen,
  setIsPurchaseRequestOpen,
  setIsSavedPurchaseRequestsOpen
}: SuprimentosDashboardProps) {

  const [suprimentosData, setSuprimentosData] = useState<any>(null);

  useEffect(() => {
    fetch('/banco/backup/Suprimentos/suprimentos-dados.json')
      .then(res => res.json())
      .then(data => setSuprimentosData(data))
      .catch(err => console.error('Error fetching suprimentos data', err));
  }, []);

  const metrics = useMemo(() => {
    if (!suprimentosData) return null;
    
    let startStr = dateRange?.startDate;
    let endStr = dateRange?.endDate;
    
    if (!startStr || !endStr) {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      startStr = formatDate(start);
      endStr = formatDate(end);
    }
    
    return calculateWeeklyReportMetrics(startStr, endStr, suprimentosData);
  }, [suprimentosData, dateRange]);

  if (!metrics) {
    return <div className="p-6 text-slate-400">Carregando dados de suprimentos...</div>;
  }

  const janelasData = [
    { name: '1ª Janela', valor: metrics.solicitacoesJanela1 },
    { name: '2ª Janela', valor: metrics.solicitacoesJanela2 }
  ];

  const emergenciasData = [
    ...metrics.emergenciaisForaJanela1,
    ...metrics.emergenciaisForaJanela2
  ].reduce((acc, curr) => {
    const existing = acc.find(x => x.obra === curr.obra);
    if (existing) {
      existing.valor += curr.count;
    } else {
      acc.push({ obra: curr.obra, valor: curr.count });
    }
    return acc;
  }, [] as Array<{obra: string, valor: number}>)
   .sort((a, b) => b.valor - a.valor)
   .slice(0, 5); // top 5

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  return (
    <div className="p-6 flex flex-col gap-6 animate-fade-in text-slate-300 min-h-screen" style={{ backgroundColor: '#0B132B' }}>
      
      {/* HEADER */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-white tracking-widest uppercase flex items-center gap-2">
            <span className="w-2 h-6 bg-blue-600 rounded-sm"></span>
            DASHBOARD EXECUTIVO DE SUPRIMENTOS
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setIsWeeklyReportModalOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.3)]">
            <Download size={15} /> Emite Relatório
          </button>
          <button onClick={() => setIsPurchaseRequestOpen(true)} className="inline-flex items-center gap-2 rounded-md border border-orange-500/50 bg-orange-500/10 px-4 py-2 text-xs font-bold text-orange-400 transition hover:bg-orange-500 hover:text-white">
            <ClipboardPlus size={15} /> Solicitação de Compras
          </button>
          <button onClick={() => setIsSavedPurchaseRequestsOpen(true)} className="rounded-md border border-slate-600 bg-slate-800/50 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-blue-500 hover:text-blue-400">
            Requisições Salvas
          </button>
        </div>
      </div>

      {/* TOP KPIs */}
      <div className="grid grid-cols-5 gap-4">
        <div className="bg-[#151F38] border-l-4 border-blue-500 rounded-r-lg p-4 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-blue-500/20 rounded-lg text-blue-400">
            <ClipboardPlus size={24} />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Solicitações Totais</p>
            <p className="text-2xl font-black text-white">{metrics.totalSolicitacoes}</p>
          </div>
        </div>
        
        <div className="bg-[#151F38] border-l-4 border-emerald-500 rounded-r-lg p-4 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-emerald-500/20 rounded-lg text-emerald-400">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Lead Time Médio</p>
            <p className="text-2xl font-black text-white">{metrics.leadTimeEntregaDias} <span className="text-sm font-normal text-slate-500">dias</span></p>
          </div>
        </div>

        <div className="bg-[#151F38] border-l-4 border-amber-500 rounded-r-lg p-4 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-amber-500/20 rounded-lg text-amber-400">
            <Calendar size={24} />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Tempo de Cotação</p>
            <p className="text-2xl font-black text-white">{metrics.tempoMedioCotacaoDias} <span className="text-sm font-normal text-slate-500">dia(s)</span></p>
          </div>
        </div>

        <div className="bg-[#151F38] border-l-4 border-red-500 rounded-r-lg p-4 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-red-500/20 rounded-lg text-red-400">
            <AlertTriangle size={24} />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Ruptura Estoque</p>
            <p className="text-2xl font-black text-white">{metrics.rupturaEstoquePercent}%</p>
          </div>
        </div>

        <div className="bg-[#151F38] border-l-4 border-purple-500 rounded-r-lg p-4 shadow-lg flex items-center gap-4">
          <div className="p-3 bg-purple-500/20 rounded-lg text-purple-400">
            <FileX size={24} />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase leading-tight">Não Atendidas / Canceladas</p>
            <p className="text-2xl font-black text-white">{metrics.solicitacoesNaoAtendidas}</p>
          </div>
        </div>
      </div>

      {/* ROW 1: CHARTS */}
      <div className="grid grid-cols-3 gap-6">
        
        {/* Janelas */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
            <Package size={16} className="text-blue-500" /> Solicitações por Janela
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={janelasData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 11}} />
                <YAxis stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 11}} />
                <Tooltip cursor={{fill: '#1e293b'}} contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                <Bar dataKey="valor" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Emergenciais */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
            <TrendingUp size={16} className="text-red-500" /> Limite de Compras Emergenciais
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={emergenciasData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 11}} />
                <YAxis dataKey="obra" type="category" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 9}} width={120} />
                <Tooltip cursor={{fill: '#1e293b'}} contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                <Bar dataKey="valor" fill="#ef4444" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lead time e Cotação list */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col justify-center gap-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Lead Time e Cotação</h3>
          
          <div className="bg-[#0f172a] rounded-lg p-4 border-l-4 border-emerald-500">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Pedido → Recebido</p>
            <p className="text-xl font-black text-white">{metrics.leadTimeEntregaDias} <span className="text-xs text-slate-500">dias</span></p>
          </div>

          <div className="bg-[#0f172a] rounded-lg p-4 border-l-4 border-blue-500">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Solicitação → Pedido</p>
            <p className="text-xl font-black text-white">{metrics.leadTimeComprasDias} <span className="text-xs text-slate-500">dias</span></p>
          </div>

          <div className="bg-[#0f172a] rounded-lg p-4 border-l-4 border-amber-500">
            <p className="text-[10px] text-slate-400 font-bold uppercase">Média de Cotação</p>
            <p className="text-xl font-black text-white">{metrics.tempoMedioCotacaoDias} <span className="text-xs text-slate-500">dias</span></p>
          </div>
        </div>
      </div>

      {/* ROW 2: ESTOQUE */}
      <div className="grid grid-cols-3 gap-6">
        
        {/* Tabela Valor Estoque */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4">Valor de Estoque das Obras</h3>
          <div className="overflow-auto h-64 pr-2 custom-scrollbar">
            <table className="w-full text-left text-xs font-medium border-collapse">
              <thead className="sticky top-0 bg-[#151F38]">
                <tr className="text-slate-500 border-b border-slate-800 uppercase tracking-wider text-[9px] font-bold">
                  <th className="py-2 px-2">Centro de Custo</th>
                  <th className="py-2 px-2 text-right">Valor (R$)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {metrics.estoqueObras.map((o, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-2 text-[10px] text-slate-300 truncate max-w-[150px]">{o.obra}</td>
                    <td className="py-2.5 px-2 text-right text-emerald-400 font-mono font-bold">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(o.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Representatividade */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Representatividade do Estoque</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.estoqueObras.slice(0,5)}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="percentual"
                  nameKey="obra"
                  label={({percent}) => `${(percent * 100).toFixed(1)}%`}
                >
                  {metrics.estoqueObras.slice(0,5).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '10px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cobertura */}
        <div className="bg-[#151F38] border border-slate-800 rounded-xl p-5 shadow-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4">Cobertura de Estoque (Dias)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.coberturaEstoque.filter(c => c.coberturaDias !== null).slice(0,5)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 11}} />
                <YAxis dataKey="obra" type="category" stroke="#64748b" tick={{fill: '#94a3b8', fontSize: 9}} width={120} />
                <Tooltip cursor={{fill: '#1e293b'}} contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                <Bar dataKey="coberturaDias" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
}
