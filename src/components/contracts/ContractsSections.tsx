import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgePercent,
  BarChart3,
  Building2,
  CircleDollarSign,
  FileText,
  Gauge,
  History,
  Layers3,
  Landmark,
  Target,
  TrendingUp,
  Wallet,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from 'recharts';
import { Project5DDetails } from '../../types';
import { ContractsInsights, getProjectExecutedValue, getProjectMargin, getProjectProgress, getProjectRiskScore } from '../../modules/contratos/kpis/contractsModel';
import ContractsKpiCard from './ContractsKpiCard';
import BrazilUfMap from './BrazilUfMap';

function formatMi(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1) {
    const unidade = abs >= 2 ? 'Milhões' : 'Milhão';
    return `R$ ${value.toFixed(2).replace('.', ',')} ${unidade}`;
  }

  const mil = value * 1000;
  return `R$ ${mil.toFixed(0).replace('.', ',')} Mil`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getProgressTone(progress: number) {
  if (progress >= 75) return 'from-emerald-500 to-emerald-400';
  if (progress >= 45) return 'from-amber-500 to-orange-400';
  return 'from-sky-500 to-cyan-400';
}

function getRiskTone(score: number) {
  if (score >= 75) return 'border-red-500/30 bg-red-500/10 text-red-300';
  if (score >= 45) return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
}

function getSeverityStyle(severity: 'warning' | 'critical' | 'info') {
  switch (severity) {
    case 'critical':
      return 'border-red-500/30 bg-red-500/10 text-red-200';
    case 'warning':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
    default:
      return 'border-cyan-500/20 bg-cyan-500/10 text-cyan-200';
  }
}

function getScoreLabel(score: number) {
  if (score >= 75) return 'Alto risco';
  if (score >= 45) return 'Atenção';
  return 'Baixo risco';
}

type DetailTab = 'visao_geral' | 'financeiro' | 'custos_margem' | 'juridico' | 'documentos' | 'historico';

interface ContractsSectionsProps {
  projectDetails: Project5DDetails;
  availableProjects: Project5DDetails[];
  contractsInsights: ContractsInsights;
  selectedProjectId: string;
  onSelectProjectId: (projectId: string) => void;
}

export default function ContractsSections({
  projectDetails,
  availableProjects,
  contractsInsights,
  selectedProjectId,
  onSelectProjectId,
}: ContractsSectionsProps) {
  const portfolio = [...availableProjects].sort((left, right) => getProjectRiskScore(right) - getProjectRiskScore(left));
  const [activeDetailTab, setActiveDetailTab] = useState<DetailTab>('visao_geral');

  useEffect(() => {
    onSelectProjectId(projectDetails.id);
  }, [onSelectProjectId, projectDetails.id]);

  const selectedProject = portfolio.find(project => project.id === selectedProjectId) ?? portfolio[0] ?? projectDetails;
  const selectedProgress = getProjectProgress(selectedProject);
  const selectedExecuted = getProjectExecutedValue(selectedProject);
  const selectedSaldo = Math.max(0, selectedProject.valorContratado - selectedExecuted);
  const selectedMargin = getProjectMargin(selectedProject);
  const selectedRiskScore = getProjectRiskScore(selectedProject);
  const selectedStatus = getScoreLabel(selectedRiskScore);
  const blocos = contractsInsights.blocos;
  const risco = contractsInsights.risco;
  const performance = contractsInsights.performance;
  const estrategia = contractsInsights.estrategia;
  const summaryAlerts = contractsInsights.alertas.length > 0
    ? contractsInsights.alertas
    : [{ severity: 'info' as const, text: 'Sem alertas críticos para a carteira nesta visão.' }];

  const selectedBarData = selectedProject.custosEtapa.map(item => ({
    etapa: item.etapa,
    previsto: item.previsto / 1000000,
    realizado: item.realizado / 1000000,
  }));

  const selectedTimeline = selectedProject.cronograma.map((etapa, index) => ({
    etapa: etapa.etapa,
    concluido: etapa.concluido,
    color: index % 2 === 0 ? 'bg-orange-500' : 'bg-sky-500',
  }));

  const detailTabs: Array<{ id: DetailTab; label: string; icon: typeof FileText }> = [
    { id: 'visao_geral', label: 'Visão Geral', icon: FileText },
    { id: 'financeiro', label: 'Financeiro', icon: CircleDollarSign },
    { id: 'custos_margem', label: 'Custos & Margem', icon: BarChart3 },
    { id: 'juridico', label: 'Jurídico', icon: Landmark },
    { id: 'documentos', label: 'Documentos', icon: Layers3 },
    { id: 'historico', label: 'Histórico', icon: History },
  ];

  const typeColors = ['#2563eb', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <ContractsKpiCard title="Receita Contratada Total" value={formatMi(blocos.receitaContratadaTotal / 1000000)} subtitle="carteira consolidada" icon={<CircleDollarSign size={18} />} toneClassName="border-slate-800 bg-[#0b1329]" />
        <ContractsKpiCard title="Receita Executada" value={formatMi(blocos.receitaExecutada / 1000000)} subtitle="medições realizadas" icon={<CheckCircle2 size={18} />} toneClassName="border-slate-800 bg-[#0b1329]" />
        <ContractsKpiCard title="Backlog" value={formatMi(blocos.backlog / 1000000)} subtitle="saldo contratual em aberto" icon={<Target size={18} />} toneClassName="border-slate-800 bg-[#0b1329]" />
        <ContractsKpiCard title="Score médio da carteira" value={estrategia.scoreMedioCarteira.toFixed(0)} subtitle="visão executiva consolidada" icon={<Gauge size={18} />} toneClassName="border-slate-800 bg-[#0b1329]" />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_0.95fr]">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.25em] text-orange-300">
                  <Building2 size={12} />
                  Contrato em destaque
                </div>
                <h2 className="mt-3 text-2xl font-black tracking-wide text-white">{selectedProject.contrato}</h2>
                <p className="mt-1 text-sm text-slate-400">{selectedProject.cliente}</p>
              </div>

              <div className={`rounded-2xl border px-4 py-3 ${getRiskTone(selectedRiskScore)}`}>
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em]">
                  <Gauge size={12} />
                  Score de risco
                </div>
                <div className="mt-2 flex items-end gap-2">
                  <span className="text-3xl font-black leading-none">{selectedRiskScore}</span>
                  <span className="pb-1 text-xs font-semibold">{selectedStatus}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Número do contrato</p><p className="mt-1 truncate text-sm font-bold text-white">{selectedProject.contrato}</p></div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Órgão</p><p className="mt-1 truncate text-sm font-bold text-white">{selectedProject.cliente}</p></div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Valor total</p><p className="mt-1 text-sm font-black text-white">{formatMi(selectedProject.valorContratado / 1000000)}</p></div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Executado</p><p className="mt-1 text-sm font-black text-emerald-300">{formatMi(selectedExecuted / 1000000)}</p></div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Saldo</p><p className="mt-1 text-sm font-black text-orange-300">{formatMi(selectedSaldo / 1000000)}</p></div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Status</p><p className="mt-1 text-sm font-black text-slate-100">{selectedStatus}</p></div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Barra de execução</span>
                <span>{selectedProgress.toFixed(0)}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-800">
                <div className={`h-full rounded-full bg-gradient-to-r ${getProgressTone(selectedProgress)}`} style={{ width: `${clamp(selectedProgress, 0, 100)}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <ContractsKpiCard title="Receita projetada 90 dias" value={formatMi(blocos.receitaProjetada90Dias / 1000000)} subtitle={`↑ ${Math.abs(blocos.tendenciaMensal).toFixed(0)}% vs mês anterior`} icon={<TrendingUp size={18} />} toneClassName="border-emerald-500/20 bg-emerald-500/10" />
              <ContractsKpiCard title="Margem média" value={`${blocos.margemMedia.toFixed(1)}%`} subtitle="margem consolidada da carteira" icon={<BadgePercent size={18} />} toneClassName="border-sky-500/20 bg-sky-500/10" />
              <ContractsKpiCard title="Valor vencendo em 60 dias" value={formatMi(risco.valorVencendo60Dias / 1000000)} subtitle="janela de atenção imediata" icon={<AlertTriangle size={18} />} toneClassName="border-red-500/20 bg-red-500/10" />
              <ContractsKpiCard title="Índice de renovação" value={`${estrategia.indiceRenovacao.toFixed(1)}%`} subtitle="contratos com continuidade saudável" icon={<Wallet size={18} />} toneClassName="border-fuchsia-500/20 bg-fuchsia-500/10" />
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Exposição Atual</p>
              <h3 className="mt-1 text-sm font-bold text-white">Alertas inteligentes</h3>
            </div>
            <AlertTriangle size={18} className="text-orange-300" />
          </div>
          <div className="mt-4 space-y-3">
            {summaryAlerts.map((alerta, index) => (
              <div key={`${alerta.severity}-${index}`} className={`rounded-xl border px-3 py-3 text-sm ${getSeverityStyle(alerta.severity)}`}>{alerta.text}</div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-orange-500/25 bg-orange-500/10 p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-orange-200">Contratos com risco alto</p><p className="mt-3 text-3xl font-black text-white">{risco.contratosAltoRisco}</p></div>
            <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-red-200">Órgãos com atraso recorrente</p><p className="mt-3 text-3xl font-black text-white">{risco.orgaosComAtrasoRecorrente}</p></div>
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-amber-200">Top 3 órgãos</p><p className="mt-3 text-3xl font-black text-white">{risco.concentracaoTop3Orgaos.length}</p></div>
            <div className="rounded-2xl border border-fuchsia-500/25 bg-fuchsia-500/10 p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-fuchsia-200">Percentual aditivado</p><p className="mt-3 text-3xl font-black text-white">{estrategia.percentualAditivado.toFixed(1)}%</p></div>
          </div>
        </aside>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <BrazilUfMap data={performance.receitaPorUf} />
        </div>

        <div className="xl:col-span-4 rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Receita por tipo</p>
              <h3 className="mt-1 text-sm font-bold text-white">Segmentação da carteira</h3>
            </div>
            <BarChart3 size={18} className="text-emerald-300" />
          </div>
          <div className="mt-4 grid grid-cols-12 items-center gap-4">
            <div className="col-span-5 h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={performance.receitaPorTipo} cx="50%" cy="50%" innerRadius={50} outerRadius={76} paddingAngle={2} dataKey="valor">
                    {performance.receitaPorTipo.map((entry, index) => <Cell key={entry.tipo} fill={typeColors[index % typeColors.length]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="col-span-7 space-y-2 text-xs">
              {performance.receitaPorTipo.map((item, index) => (
                <div key={item.tipo} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: typeColors[index % typeColors.length] }} />
                    <span className="font-semibold text-slate-300">{item.tipo}</span>
                  </div>
                  <span className="font-mono font-bold text-white">{item.percentual.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Crescimento mensal</p>
              <h3 className="mt-1 text-sm font-bold text-white">Tendência da carteira</h3>
            </div>
            <BarChart3 size={18} className="text-sky-300" />
          </div>
          <div className="mt-4 h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={performance.crescimentoMensal} margin={{ top: 5, right: 0, bottom: 0, left: -24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                <XAxis dataKey="mes" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="valor" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/30 p-3">
            <p className="text-[10px] uppercase tracking-[0.28em] text-slate-500">Ticket médio</p>
            <p className="mt-2 text-2xl font-black text-white">{formatMi(performance.ticketMedio / 1000000)}</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 shadow-xl shadow-slate-950/30"><p className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-100">Score médio da carteira</p><p className="mt-3 text-3xl font-black text-white">{estrategia.scoreMedioCarteira.toFixed(0)}</p><p className="mt-1 text-xs text-emerald-100/80">mapa consolidado de risco</p></div>
        <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-5 shadow-xl shadow-slate-950/30"><p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-100">Previsão de caixa</p><p className="mt-3 text-3xl font-black text-white">{formatMi(estrategia.previsaoCaixa / 1000000)}</p><p className="mt-1 text-xs text-cyan-100/80">janela estratégica de 90 dias</p></div>
        <div className="rounded-2xl border border-violet-500/20 bg-violet-500/10 p-5 shadow-xl shadow-slate-950/30"><p className="text-[10px] font-black uppercase tracking-[0.28em] text-violet-100">Índice de renovação</p><p className="mt-3 text-3xl font-black text-white">{estrategia.indiceRenovacao.toFixed(1)}%</p><p className="mt-1 text-xs text-violet-100/80">contratos com continuidade saudável</p></div>
        <div className="rounded-2xl border border-fuchsia-500/20 bg-fuchsia-500/10 p-5 shadow-xl shadow-slate-950/30"><p className="text-[10px] font-black uppercase tracking-[0.28em] text-fuchsia-100">Percentual aditivado</p><p className="mt-3 text-3xl font-black text-white">{estrategia.percentualAditivado.toFixed(1)}%</p><p className="mt-1 text-xs text-fuchsia-100/80">nível premium de governança</p></div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Detalhe inteligente do contrato</p>
              <h3 className="mt-1 text-lg font-black text-white">{selectedProject.cliente}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {detailTabs.map(tab => {
                const Icon = tab.icon;
                const active = activeDetailTab === tab.id;
                return (
                  <button key={tab.id} onClick={() => setActiveDetailTab(tab.id)} className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${active ? 'border-orange-500/40 bg-orange-500/15 text-orange-200' : 'border-slate-700 bg-slate-950/30 text-slate-400 hover:text-white'}`}>
                    <Icon size={13} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-4">
              {activeDetailTab === 'visao_geral' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Executado</p><p className="mt-1 text-lg font-black text-white">{formatMi(selectedExecuted / 1000000)}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Saldo</p><p className="mt-1 text-lg font-black text-white">{formatMi(selectedSaldo / 1000000)}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Margem</p><p className="mt-1 text-lg font-black text-emerald-300">{selectedMargin.toFixed(1)}%</p></div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                      <span>Timeline elegante</span>
                      <span>Contrato → Aditivo → Empenho → Pagamento → Renovação</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {selectedTimeline.map((item, index) => (
                        <div key={item.etapa} className="flex items-center gap-2">
                          <div className="rounded-full border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200">{item.etapa}</div>
                          {index < selectedTimeline.length - 1 && <ChevronRight size={14} className="text-slate-600" />}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeDetailTab === 'financeiro' && (
                <div>
                  <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Score de risco</p><p className="mt-1 text-lg font-black text-white">{selectedRiskScore}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Status</p><p className="mt-1 text-lg font-black text-white">{selectedStatus}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Prazo</p><p className="mt-1 text-lg font-black text-white">{selectedProject.prazoContratual}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Progresso</p><p className="mt-1 text-lg font-black text-white">{selectedProgress.toFixed(0)}%</p></div>
                  </div>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={selectedBarData} margin={{ top: 5, right: 0, bottom: 0, left: -24 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                        <XAxis dataKey="etapa" stroke="#64748b" fontSize={10} tickLine={false} interval={0} angle={-18} textAnchor="end" height={60} />
                        <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} />
                        <Bar dataKey="previsto" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="realizado" fill="#22c55e" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {activeDetailTab === 'custos_margem' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Valor total</p><p className="mt-1 text-lg font-black text-white">{formatMi(selectedProject.valorContratado / 1000000)}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Executado</p><p className="mt-1 text-lg font-black text-emerald-300">{formatMi(selectedExecuted / 1000000)}</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Margem real</p><p className="mt-1 text-lg font-black text-emerald-300">{selectedMargin.toFixed(1)}%</p></div>
                    <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-3"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Saldo</p><p className="mt-1 text-lg font-black text-orange-300">{formatMi(selectedSaldo / 1000000)}</p></div>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1329] p-3">
                    <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-400"><span>Margem estimada vs real</span><span>Visual premium de governança</span></div>
                    <div className="grid gap-2">
                      {selectedProject.custosEtapa.map(item => (
                        <div key={item.etapa} className="grid grid-cols-[1.3fr_1fr_1fr_0.8fr] items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2 text-xs">
                          <span className="font-semibold text-slate-200">{item.etapa}</span>
                          <span className="font-mono text-slate-400">Prev. {formatCurrency(item.previsto)}</span>
                          <span className="font-mono text-slate-400">Real {formatCurrency(item.realizado)}</span>
                          <span className={`text-right font-mono font-bold ${item.desvio > 0 ? 'text-orange-300' : 'text-emerald-300'}`}>{item.desvio > 0 ? '+' : ''}{formatCurrency(item.desvio)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeDetailTab === 'juridico' && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Gestor</p><p className="mt-1 text-lg font-black text-white">{selectedProject.gerenteObra}</p></div>
                  <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-4"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Prazo contratual</p><p className="mt-1 text-lg font-black text-white">{selectedProject.prazoContratual}</p></div>
                  <div className="rounded-xl border border-slate-800 bg-[#0b1329] p-4 md:col-span-2"><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Cabeçalho fixo superior</p><p className="mt-2 text-sm text-slate-300">Número do contrato, órgão, valor total, executado, saldo, score de risco e status permanecem visíveis neste painel.</p></div>
                </div>
              )}

              {activeDetailTab === 'documentos' && (
                <div className="space-y-3">
                  {['Contrato principal assinado', 'Aditivos e apostilamentos', 'Empenhos e medições', 'Notas fiscais vinculadas', 'Certidões e validade'].map((item, index) => (
                    <div key={item} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b1329] px-4 py-3">
                      <div className="flex items-center gap-3"><span className={`h-2.5 w-2.5 rounded-full ${index < 3 ? 'bg-emerald-400' : 'bg-amber-400'}`} /><span className="text-sm font-semibold text-slate-200">{item}</span></div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">Controle de validade</span>
                    </div>
                  ))}
                </div>
              )}

              {activeDetailTab === 'historico' && (
                <div className="space-y-3">
                  {selectedProject.cronograma.map((item, index) => (
                    <div key={item.etapa} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0b1329] px-4 py-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 ${index % 2 === 0 ? 'bg-orange-500/15 text-orange-300' : 'bg-sky-500/15 text-sky-300'}`}>{index + 1}</div>
                      <div className="flex-1"><p className="text-sm font-bold text-white">{item.etapa}</p><p className="text-xs text-slate-500">Cronologia contratual e medição de progresso</p></div>
                      <span className="text-sm font-black text-slate-200">{item.concluido}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Carteira</p>
                  <h4 className="mt-1 text-sm font-bold text-white">Lista resumida de contratos</h4>
                </div>
                <span className="text-[10px] font-bold text-slate-500">{portfolio.length} contratos</span>
              </div>
              <div className="mt-3 space-y-2">
                {portfolio.slice(0, 6).map(project => {
                  const score = getProjectRiskScore(project);
                  const progress = getProjectProgress(project);
                  return (
                    <button key={project.id} onClick={() => onSelectProjectId(project.id)} className={`w-full rounded-xl border px-3 py-3 text-left transition-colors ${selectedProject.id === project.id ? 'border-orange-500/40 bg-orange-500/10' : 'border-slate-800 bg-[#0b1329] hover:bg-slate-900/80'}`}>
                      <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">{project.contrato}</p><p className="mt-1 text-sm font-bold text-white">{project.cliente}</p></div><span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${getRiskTone(score)}`}>{score}</span></div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"><div className={`h-full rounded-full bg-gradient-to-r ${getProgressTone(progress)}`} style={{ width: `${clamp(progress, 0, 100)}%` }} /></div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400"><span>{progress.toFixed(0)}% executado</span><span>{formatMi(project.valorContratado / 1000000)}</span></div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
          <div className="flex items-center justify-between"><div><p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Inteligência estratégica</p><h3 className="mt-1 text-sm font-bold text-white">Insights automáticos</h3></div><BadgePercent size={18} className="text-emerald-300" /></div>
          <div className="mt-4 space-y-3">
            {[
              `Você está concentrando ${risco.concentracaoTop3Orgaos.map(item => item.percentual).reduce((sum, value) => sum + value, 0).toFixed(0)}% da receita nos 3 maiores órgãos.`,
              `Seu prazo médio de pagamento ganhou tração com carteira em ${estrategia.scoreMedioCarteira.toFixed(0)} pontos de risco médio.`,
              `Backlog atual sustenta aproximadamente ${formatMi(estrategia.previsaoCaixa / 1000000)} em previsão de caixa.`,
            ].map(text => <div key={text} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3 text-sm text-slate-300">{text}</div>)}
          </div>
        </aside>
      </section>
    </div>
  );
}
