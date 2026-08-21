import { useEffect, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import { CompanyBalanceModal } from './components/CompanyBalanceModal';
import GeneralDashboard from './modules/visao_geral/components/GeneralDashboard';
import FinancialDashboard from './modules/financeiro/components/FinancialDashboard';
import CashFlowDashboard from './modules/fluxo_caixa/components/CashFlowDashboard';
import ContractsDashboard from './modules/contratos/components/ContractsDashboard';
import Project5DPanel from './modules/projeto_5d/components/Project5DPanel';
import PurchaseRequestModal from './components/PurchaseRequestModal';
import SavedPurchaseRequestsModal from './components/SavedPurchaseRequestsModal';
import WeeklyReportModal from './modules/relatorio/components/WeeklyReportModal';
import { SuprimentosDashboard } from './modules/suprimentos/components/SuprimentosDashboard';
import { AuditEntry, FilterState } from './types';
import {
  getDashboardData,
  OBRAS_DETAILS,
} from './data';
import {
  buildDashboardDataFromSnapshot,
  buildSuprimentosData,
  buildRhData,
  buildFinanceiroMensal,
  buildFluxoCaixaDetalhado,
  buildIndicadoresFinanceiros,
  buildUltimasMovimentacoes,
  buildFinanceResults,
  buildComprasKpisReais,
  buildTopFornecedoresReais,
  buildPedidosAbertosReais,
  buildTopComprasReais,
  buildComprasCategoriasReais,
  buildComprasStatusReais,
  getFilterOptionsFromSnapshot,
  loadSiengeBancoSnapshot,
  SiengeBancoSnapshot,
} from './bancoData';
import { resolveObraSelection } from './modules/financeiro/services/obraSelection';
import { getMostRecentSyncAt } from './modules/financeiro/services/lastUpdatedAt';
import {
  buildCustoRealAuditDescription,
  buildCustoRealAuditDetails,
  buildLoadAuditDetails,
  buildNfpgAuditDescription,
  buildNfpgAuditDetails,
  buildRfaturadaAuditDescription,
  buildRfaturadaAuditDetails,
} from './modules/financeiro/services/auditDetails';
import {
  buildDefaultDateRange,
  buildRangeFromPreset,
  clampDate,
  createInitialModuleStates,
  DatePreset,
  MODULE_TABS,
  ModuleState,
  ModuleTab,
} from './modules/dashboard/store/moduleStore';
import { loadBackupWindow, syncBackupWindowSources } from './modules/dashboard/services/moduleBackupService';
import {
  Building2,
  HardHat,
  Users,
  Award,
  FileText,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Sliders,
  ChevronRight,
  CheckCircle,
  X,
  FileSpreadsheet,
  Download,
  AlertCircle,
  ClipboardPlus
} from 'lucide-react';

export default function App() {
  const API_MIN_DATE = '2026-01-01';
  const API_MAX_DATE = '2027-01-01';

  const formatMillionsOrThousands = (value: number) => {
    const miValue = value / 1_000_000;
    const absMi = Math.abs(miValue);
    if (absMi >= 1) {
      const unidade = absMi >= 2 ? 'Milhões' : 'Milhão';
      return `R$ ${miValue.toFixed(2).replace('.', ',')} ${unidade}`;
    }

    const mil = Math.round(value / 1_000);
    return `R$ ${mil.toLocaleString('pt-BR')} Mil`;
  };

  const [activeTab, setActiveTab] = useState<ModuleTab>('visao_geral');
  const [baseSnapshot, setBaseSnapshot] = useState<SiengeBancoSnapshot | null>(null);
  const [moduleStates, setModuleStates] = useState<Record<ModuleTab, ModuleState>>(() =>
    createInitialModuleStates(API_MIN_DATE, API_MAX_DATE),
  );
  const [isPurchaseRequestOpen, setIsPurchaseRequestOpen] = useState(false);
  const [isSavedPurchaseRequestsOpen, setIsSavedPurchaseRequestsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isWeeklyReportModalOpen, setIsWeeklyReportModalOpen] = useState(false);
  const [isBalanceModalOpen, setIsBalanceModalOpen] = useState(false);
  const [balanceModalCompany, setBalanceModalCompany] = useState({
    companyId: '1',
    companyName: 'Empresa A',
    entradas: 0,
    saidas: 0,
  });

  const activeModule = activeTab;
  const moduleState = moduleStates[activeModule];
  const {
    filters,
    filterOptions,
    dateRange,
    datePreset,
    snapshot,
    isRefreshing,
    refreshError,
    lastUpdatedAt,
    auditEntries,
  } = moduleState;

  const updateActiveModule = (updater: (state: ModuleState) => ModuleState) => {
    setModuleStates(prev => ({
      ...prev,
      [activeModule]: updater(prev[activeModule]),
    }));
  };

  const setFilters: React.Dispatch<React.SetStateAction<FilterState>> = updater => {
    updateActiveModule(state => ({
      ...state,
      filters: typeof updater === 'function' ? updater(state.filters) : updater,
    }));
  };

  const setDateRange = (range: { startDate: string; endDate: string }) => {
    updateActiveModule(state => ({ ...state, dateRange: range }));
  };

  const setDatePreset = (preset: DatePreset) => {
    updateActiveModule(state => ({ ...state, datePreset: preset }));
  };

  const appendAuditEntries = (entries: AuditEntry[]) => {
    if (entries.length === 0) {
      return;
    }

    updateActiveModule(state => ({
      ...state,
      auditEntries: [...entries, ...state.auditEntries].slice(0, 60),
    }));
  };

  useEffect(() => {
    let cancelled = false;

    loadSiengeBancoSnapshot().then(loadedSnapshot => {
      if (cancelled || !loadedSnapshot) {
        return;
      }

      setBaseSnapshot(loadedSnapshot);
      const nextOptions = getFilterOptionsFromSnapshot(loadedSnapshot);
      setModuleStates(prev => {
        const next = { ...prev };
        for (const tab of MODULE_TABS) {
          next[tab] = {
            ...next[tab],
            snapshot: loadedSnapshot,
            filterOptions: nextOptions,
          };
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    updateActiveModule(state => ({
      ...state,
      filters: {
        obra: state.filterOptions.obras.includes(state.filters.obra) ? state.filters.obra : 'Todas',
        periodo: state.filterOptions.periodos.includes(state.filters.periodo) ? state.filters.periodo : state.filterOptions.periodos[0],
        cliente: state.filterOptions.clientes.includes(state.filters.cliente) ? state.filters.cliente : 'Todos',
        empresa: state.filterOptions.empresas.includes(state.filters.empresa) ? state.filters.empresa : 'Todas',
        responsavel: state.filterOptions.responsaveis.includes(state.filters.responsavel) ? state.filters.responsavel : 'Todos',
      },
    }));
  }, [activeModule]);

  useEffect(() => {
    if (!baseSnapshot) {
      return;
    }

    let cancelled = false;

    loadBackupWindow(baseSnapshot, {
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    })
      .then(({ mergedSnapshot, nfpgData, rfaturadaData, custoRealData }) => {
        if (cancelled) {
          return;
        }

        const nfpgDetails = buildNfpgAuditDetails(nfpgData.items);
        const rfaturadaDetails = buildRfaturadaAuditDetails(rfaturadaData.items);
        const custoRealDetails = buildCustoRealAuditDetails(custoRealData.items);

        const nfpgDescription = buildNfpgAuditDescription(nfpgData.items);
        const rfaturadaDescription = buildRfaturadaAuditDescription(rfaturadaData.items);
        const custoRealDescription = buildCustoRealAuditDescription(custoRealData.items);

        updateActiveModule(state => ({
          ...state,
          lastUpdatedAt: getMostRecentSyncAt([nfpgData.lastSyncAt, rfaturadaData.lastSyncAt, custoRealData.lastSyncAt]),
        }));

        appendAuditEntries([
          {
            id: `load-nfpg-${Date.now()}`,
            timestamp: nfpgData.lastSyncAt ?? new Date().toISOString(),
            module: 'NFpg',
            title: 'NFpg carregado do backup',
            description: `${nfpgDescription} · Janela ${dateRange.startDate} até ${dateRange.endDate} · total em backup ${nfpgData.total}`,
            details: nfpgDetails,
            rawTransactions: nfpgData.items,
          },
          {
            id: `load-rfaturada-${Date.now() + 1}`,
            timestamp: rfaturadaData.lastSyncAt ?? new Date().toISOString(),
            module: 'Rfaturada',
            title: 'Rfaturada carregado do backup',
            description: `${rfaturadaDescription} · Janela ${dateRange.startDate} até ${dateRange.endDate} · total em backup ${rfaturadaData.total}`,
            details: rfaturadaDetails,
            rawTransactions: rfaturadaData.items,
          },
          {
            id: `load-custoreal-${Date.now() + 2}`,
            timestamp: custoRealData.lastSyncAt ?? new Date().toISOString(),
            module: 'Custo Real',
            title: 'Custo Real carregado do backup',
            description: `${custoRealDescription} · Janela ${dateRange.startDate} até ${dateRange.endDate} · total em backup ${custoRealData.total}`,
            details: custoRealDetails,
            rawTransactions: custoRealData.items,
          },
          {
            id: `load-${Date.now() + 3}`,
            timestamp: new Date().toISOString(),
            module: 'Sistema',
            title: 'Carga de backup aplicada',
            description: `Período ${dateRange.startDate} até ${dateRange.endDate} · NFpg ${nfpgData.total} · Rfaturada ${rfaturadaData.total} · CustoReal ${custoRealData.total}`,
            details: buildLoadAuditDetails(
              dateRange.startDate,
              dateRange.endDate,
              nfpgData.total,
              rfaturadaData.total,
              custoRealData.total,
            ),
          },
        ]);

        updateActiveModule(state => ({ ...state, snapshot: mergedSnapshot }));
      })
      .catch(error => {
        if (cancelled) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Falha ao carregar dados das pastas de backup.';
        updateActiveModule(state => ({ ...state, refreshError: message }));
      });

    return () => {
      cancelled = true;
    };
  }, [baseSnapshot, activeModule, dateRange.startDate, dateRange.endDate]);

  const handleRefreshFromSienge = async () => {
    try {
      updateActiveModule(state => ({ ...state, isRefreshing: true, refreshError: null }));

      const normalizedRange = {
        startDate: clampDate(dateRange.startDate, API_MIN_DATE, API_MAX_DATE),
        endDate: clampDate(dateRange.endDate, API_MIN_DATE, API_MAX_DATE),
      };

      if (normalizedRange.startDate > normalizedRange.endDate) {
        setDateRange({
          startDate: normalizedRange.endDate,
          endDate: normalizedRange.endDate,
        });
        throw new Error('A data inicial não pode ser maior que a data final.');
      }

      if (!baseSnapshot) {
        throw new Error('Snapshot base não carregado para aplicar atualização local.');
      }

      const { nfpgSync, rfaturadaSync, custoRealSync } = await syncBackupWindowSources();

      updateActiveModule(state => ({
        ...state,
        lastUpdatedAt: getMostRecentSyncAt([nfpgSync.lastSyncAt, rfaturadaSync.lastSyncAt, custoRealSync.lastSyncAt]),
      }));

      const { mergedSnapshot, nfpgData, rfaturadaData, custoRealData } = await loadBackupWindow(
        baseSnapshot,
        normalizedRange,
      );

      const nfpgDetails = buildNfpgAuditDetails(nfpgData.items);
      const rfaturadaDetails = buildRfaturadaAuditDetails(rfaturadaData.items);
      const custoRealDetails = buildCustoRealAuditDetails(custoRealData.items);

      const nfpgDescription = buildNfpgAuditDescription(nfpgData.items);
      const rfaturadaDescription = buildRfaturadaAuditDescription(rfaturadaData.items);
      const custoRealDescription = buildCustoRealAuditDescription(custoRealData.items);

      appendAuditEntries([
        {
          id: `sync-nfpg-${Date.now()}`,
          timestamp: nfpgSync.lastSyncAt,
          module: 'NFpg',
          title: 'NFpg sincronizado',
          description: `${nfpgDescription} · Janela ${nfpgSync.incrementalWindow.startDate} até ${nfpgSync.incrementalWindow.endDate} · baixados ${nfpgSync.fetchedInWindow} · total em backup ${nfpgData.total}`,
          details: nfpgDetails,
          rawTransactions: nfpgData.items,
        },
        {
          id: `sync-rfaturada-${Date.now() + 1}`,
          timestamp: rfaturadaSync.lastSyncAt,
          module: 'Rfaturada',
          title: 'Rfaturada sincronizado',
          description: `${rfaturadaDescription} · Janela ${rfaturadaSync.incrementalWindow.startDate} até ${rfaturadaSync.incrementalWindow.endDate} · baixados ${rfaturadaSync.fetchedInWindow} · total em backup ${rfaturadaData.total}`,
          details: rfaturadaDetails,
          rawTransactions: rfaturadaData.items,
        },
        {
          id: `sync-custoreal-${Date.now() + 2}`,
          timestamp: custoRealSync.lastSyncAt,
          module: 'Custo Real',
          title: 'Custo Real sincronizado',
          description: `${custoRealDescription} · Janela ${custoRealSync.incrementalWindow.startDate} até ${custoRealSync.incrementalWindow.endDate} · baixados ${custoRealSync.fetchedInWindow} · total em backup ${custoRealData.total}`,
          details: custoRealDetails,
          rawTransactions: custoRealData.items,
        },
      ]);

      updateActiveModule(state => ({
        ...state,
        lastUpdatedAt: getMostRecentSyncAt([nfpgData.lastSyncAt, rfaturadaData.lastSyncAt, custoRealData.lastSyncAt]),
      }));

      updateActiveModule(state => ({ ...state, snapshot: mergedSnapshot }));
      setDateRange(normalizedRange);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao atualizar dados do Sienge.';
      updateActiveModule(state => ({ ...state, refreshError: message }));
    } finally {
      updateActiveModule(state => ({ ...state, isRefreshing: false }));
    }
  };

  const handleSelectPreset = (preset: DatePreset) => {
    if (preset === 'custom') {
      setDatePreset('custom');
      return;
    }

    setDatePreset(preset);
    setDateRange(buildRangeFromPreset(preset, API_MIN_DATE, API_MAX_DATE));
  };

  // Calculate dashboard data dynamically based on active filters
  const dashboardData = useMemo(() => {
    const receitaComparativoMode = datePreset === 'mesAtual'
      ? 'month'
      : datePreset === 'ultimos30' || datePreset === 'trimestre'
        ? 'previous-window'
        : 'none';

    return snapshot
      ? buildDashboardDataFromSnapshot(snapshot, filters, dateRange, receitaComparativoMode)
      : getDashboardData(filters);
  }, [snapshot, filters, dateRange.startDate, dateRange.endDate, datePreset]);

  const availableProjects = useMemo(() => {
    if (snapshot) {
      return dashboardData.availableProjects;
    }

    return Object.values(OBRAS_DETAILS);
  }, [snapshot, dashboardData]);

  // Compute dynamic Obras based on selected Empresa
  const dynamicObraOptions = useMemo(() => {
    if (filters.empresa === 'Todas' || !filterOptions.empresaToObrasMap) {
      return filterOptions.obras;
    }
    return filterOptions.empresaToObrasMap[filters.empresa] || ['Todas'];
  }, [filters.empresa, filterOptions.obras, filterOptions.empresaToObrasMap]);

  const handleObraChange = (obra: string) => {
    setFilters(prev => resolveObraSelection(prev, obra, availableProjects));
  };

  const handleEmpresaChange = (empresa: string) => {
    setFilters(prev => {
      // Find the valid obras for this new empresa
      const validObrasForEmpresa = (empresa === 'Todas' || !filterOptions.empresaToObrasMap) 
        ? filterOptions.obras 
        : (filterOptions.empresaToObrasMap[empresa] || ['Todas']);

      let nextObra = prev.obra;
      // If the currently selected obra is not in the new empresa's obras list, reset it to 'Todas'
      if (nextObra !== 'Todas' && !validObrasForEmpresa.includes(nextObra)) {
        nextObra = 'Todas';
      }

      return {
        ...prev,
        empresa,
        obra: nextObra,
      };
    });
  };

  const handleSetActiveTab = (tab: string) => {
    if (MODULE_TABS.includes(tab as ModuleTab)) {
      setActiveTab(tab as ModuleTab);
      setIsSidebarOpen(false);
    }
  };

  const handleAdjustBalance = () => {
    const firstCompany = (snapshot?.empresas?.items as Array<Record<string, unknown>> | undefined)?.[0];
    setBalanceModalCompany({
      companyId: String(firstCompany?.id ?? '1'),
      companyName: String(firstCompany?.name ?? 'Empresa A'),
      entradas: Number(firstCompany?.entradas ?? firstCompany?.genesisEntradas ?? 0),
      saidas: Number(firstCompany?.saidas ?? firstCompany?.genesisSaidas ?? 0),
    });
    setIsBalanceModalOpen(true);
  };

  // Real data memos from Sienge snapshot
  const suprimentosData = useMemo(() => snapshot ? buildSuprimentosData(snapshot) : null, [snapshot]);
  const rhData = useMemo(() => snapshot ? buildRhData(snapshot) : null, [snapshot]);
  const financeiroMensal = useMemo(() => snapshot ? buildFinanceiroMensal(snapshot) : null, [snapshot]);
  const comprasKpisReais = useMemo(() => snapshot ? buildComprasKpisReais(snapshot) : null, [snapshot]);
  const topFornecedoresReais = useMemo(() => snapshot ? buildTopFornecedoresReais(snapshot) : null, [snapshot]);
  const pedidosAbertosReais = useMemo(() => snapshot ? buildPedidosAbertosReais(snapshot) : null, [snapshot]);
  const topComprasReais = useMemo(() => snapshot ? buildTopComprasReais(snapshot) : null, [snapshot]);
  const comprasCategoriasReais = useMemo(() => snapshot ? buildComprasCategoriasReais(snapshot) : null, [snapshot]);
  const comprasStatusReais = useMemo(() => snapshot ? buildComprasStatusReais(snapshot) : null, [snapshot]);
  const financeResultsReais = useMemo(() => snapshot ? buildFinanceResults(snapshot, dateRange) : null, [snapshot, dateRange.startDate, dateRange.endDate]);
  const fluxoCaixaDetalhadoReais = useMemo(() => snapshot ? buildFluxoCaixaDetalhado(snapshot) : null, [snapshot]);
  const indicadoresFinanceirosReais = useMemo(() => snapshot ? buildIndicadoresFinanceiros(snapshot, dateRange) : null, [snapshot, dateRange.startDate, dateRange.endDate]);
  const ultimasMovimentacoesReais = useMemo(() => snapshot ? buildUltimasMovimentacoes(snapshot) : null, [snapshot]);

  // Handler to switch to 5D visualization of a specific project
  const handleViewProject5D = (projectName: string) => {
    const selectedProject = availableProjects.find(project => project.name === projectName);
    setFilters(prev => ({
      ...prev,
      obra: projectName,
      cliente: selectedProject && filterOptions.clientes.includes(selectedProject.cliente) ? selectedProject.cliente : prev.cliente,
      responsavel: selectedProject && filterOptions.responsaveis.includes(selectedProject.gerenteObra) ? selectedProject.gerenteObra : prev.responsavel,
    }));
    setActiveTab('5d_obra');
  };

  return (
    <div translate="no" className="flex h-screen w-screen bg-[#060b16] text-slate-300 overflow-hidden font-sans select-none">
      <button
        type="button"
        onClick={() => setIsSidebarOpen(true)}
        className="md:hidden fixed left-3 top-3 z-50 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#0b1329]/95 px-3 py-2 text-xs font-bold text-slate-200 shadow-lg"
      >
        <Sliders size={14} />
        Menu
      </button>

      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 1. Left Sidebar Navigation & Filters */}
      <div className={`fixed inset-y-0 left-0 z-50 w-[84vw] max-w-[18rem] transform transition-transform duration-200 md:static md:z-auto md:w-64 md:max-w-none ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="relative h-full md:h-auto">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="absolute right-3 top-3 z-10 rounded-md border border-slate-700 bg-slate-900/80 p-1.5 text-slate-300 md:hidden"
            aria-label="Fechar menu lateral"
          >
            <X size={14} />
          </button>
          <Sidebar
            activeTab={activeTab}
            setActiveTab={handleSetActiveTab}
            filters={filters}
            setFilters={setFilters}
            onObraChange={handleObraChange}
            lastUpdatedAt={lastUpdatedAt}
            auditEntries={auditEntries}
            options={{ ...filterOptions, obras: dynamicObraOptions }}
          />
        </div>
      </div>

      {/* 2. Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navbar */}
        <Header
          activeTab={activeTab}
          setActiveTab={handleSetActiveTab}
          filters={filters}
          dateRange={dateRange}
          setDateRange={setDateRange}
          empresaOptions={filterOptions.empresas}
          onEmpresaChange={handleEmpresaChange}
          obraOptions={dynamicObraOptions}
          onObraChange={handleObraChange}
          activePreset={datePreset}
          onSelectPreset={handleSelectPreset}
          onRefreshFromSienge={handleRefreshFromSienge}
          isRefreshing={isRefreshing}
          refreshError={refreshError}
        />

        {isBalanceModalOpen && (
          <CompanyBalanceModal
            isOpen={isBalanceModalOpen}
            companyId={balanceModalCompany.companyId}
            companyName={balanceModalCompany.companyName}
            genesisEntradas={balanceModalCompany.entradas}
            genesisSaidas={balanceModalCompany.saidas}
            onClose={() => setIsBalanceModalOpen(false)}
            onSuccess={() => setIsBalanceModalOpen(false)}
          />
        )}

        {/* Scrollable Workspace Container */}
        <main className="flex-1 overflow-y-auto bg-[#070c19]">
          {/* Active Tab View Switcher */}

          {activeTab === 'visao_geral' && (
            <GeneralDashboard data={dashboardData} />
          )}

          {activeTab === 'financeiro' && (
            <FinancialDashboard
              data={{
                ...dashboardData,
                financeResults: financeResultsReais ?? dashboardData.financeResults,
                fluxoCaixaDetalhado: fluxoCaixaDetalhadoReais ?? dashboardData.fluxoCaixaDetalhado,
                indicadoresFinanceiros: indicadoresFinanceirosReais ?? dashboardData.indicadoresFinanceiros,
                ultimasMovimentacoes: ultimasMovimentacoesReais ?? dashboardData.ultimasMovimentacoes,
                fluxoCaixaMensal: financeiroMensal
                  ? financeiroMensal.map(r => ({ mes: r.mes, projetado: parseFloat((r.projetado / 1000000).toFixed(2)), realizado: r.isProjection ? 0 : parseFloat((r.compras / 1000000).toFixed(2)) }))
                  : dashboardData.fluxoCaixaMensal,
                activeFilters: filters,
                activeDateRange: dateRange,
                companyCatalog: (snapshot?.empresas.items as Array<Record<string, unknown>> | undefined) ?? [],
                rawDatasets: {
                  notasFiscaisCompra: (snapshot?.financeiro.datasets?.notasFiscaisCompra?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  contasReceberParcelas: (snapshot?.financeiro.datasets?.contasReceberParcelas?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  contasReceberOperacional: (snapshot?.financeiro.datasets?.contasReceberOperacional?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  receitaOperacionalOficialMensal: (snapshot?.financeiro.datasets?.receitaOperacionalOficialMensal?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  contasPagarParcelas: (snapshot?.financeiro.datasets?.contasPagarParcelas?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  movimentacoesCaixaBancos: (snapshot?.financeiro.datasets?.movimentacoesCaixaBancos?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  extratoContas: (snapshot?.financeiro.datasets?.extratoContas?.items as Array<Record<string, unknown>> | undefined) ?? [],
                  custoReal: (snapshot?.financeiro.datasets?.custoReal?.items as Array<Record<string, unknown>> | undefined) ?? [],
                },
              }}
            />
          )}

          {activeTab === 'fluxo_caixa' && (
            <CashFlowDashboard 
              snapshot={snapshot} 
              onRefresh={handleRefreshFromSienge}
              isRefreshing={isRefreshing}
              filters={filters}
              dateRange={dateRange}
              setDateRange={setDateRange}
              onOpenBalanceAdjustment={handleAdjustBalance}
            />
          )}

          {activeTab === 'compras' && (
            <ContractsDashboard data={{
              ...dashboardData,
              kpis: comprasKpisReais ? { ...dashboardData.kpis, ...comprasKpisReais } : dashboardData.kpis,
              topFornecedores: topFornecedoresReais ?? dashboardData.topFornecedores,
              pedidosEmAberto: pedidosAbertosReais ?? dashboardData.pedidosEmAberto,
              comprasCategoria: comprasCategoriasReais ?? dashboardData.comprasCategoria,
              comprasStatus: comprasStatusReais ?? dashboardData.comprasStatus,
              curvaSData: financeiroMensal
                ? (() => {
                    const lastReal = financeiroMensal.filter(r => !r.isProjection && r.compras > 0);
                    const maxCompras = lastReal.reduce((s, r) => s + r.compras, 0);
                    let cum = 0;
                    return financeiroMensal.map(r => {
                      cum += r.compras;
                      const pct = maxCompras === 0 ? 0 : parseFloat(((cum / maxCompras) * 100).toFixed(1));
                      return { mes: r.mes, previstoFisico: Math.min(100, parseFloat((pct * 1.06).toFixed(1))), realizadoFisico: r.isProjection ? 0 : pct, realizadoFinanceiro: r.isProjection ? 0 : parseFloat((pct * 0.94).toFixed(1)) };
                    });
                  })()
                : dashboardData.curvaSData,
            }} />
          )}

          {activeTab === '5d_obra' && (
            <div className="p-6">
              <Project5DPanel projectDetails={dashboardData.projectDetails} />
            </div>
          )}

          {/* OBRAS: Project Directory Page */}
          {activeTab === 'obras' && (
            <div className="p-6 flex flex-col gap-6 animate-fade-in text-slate-300">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-white tracking-wider uppercase">Diretório de Obras em Execução</h2>
                  <p className="text-xs text-slate-500 mt-1">Visão integrada das obras ativas do Grupo Potencial.</p>
                </div>
                <span className="text-xs bg-[#122240] text-orange-400 font-bold px-3 py-1 rounded-md border border-orange-500/20">
                  Total: 3 Projetos Ativos
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {availableProjects.map(project => {
                  const progress = Math.round(
                    project.cronograma.reduce((sum, c) => sum + c.concluido, 0) / project.cronograma.length
                  );
                  return (
                    <div
                      key={project.id}
                      className="bg-[#0b1329] border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between shadow-lg hover:border-orange-500/50 transition-all duration-200"
                    >
                      <div className="p-5 flex flex-col gap-4">
                        <div className="flex items-start justify-between">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{project.tipo}</span>
                            <h3 className="font-extrabold text-white text-sm mt-1">{project.name}</h3>
                          </div>
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded ${
                            project.datas.atrasoDias > 0 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}>
                            {project.datas.atrasoDias > 0 ? 'Atenção' : 'No Prazo'}
                          </span>
                        </div>

                        {/* Progress */}
                        <div className="flex flex-col gap-1.5">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-400">Progresso Físico Médio</span>
                            <span className="text-orange-400 font-mono">{progress}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full" style={{ width: `${progress}%` }} />
                          </div>
                        </div>

                        {/* Details */}
                        <div className="flex flex-col gap-1.5 text-xs border-t border-slate-800/60 pt-3">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Cliente:</span>
                            <span className="font-semibold text-slate-300">{project.cliente}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Valor Contratado:</span>
                            <span className="font-bold text-white">{formatMillionsOrThousands(project.valorContratado)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Gerente:</span>
                            <span className="font-semibold text-slate-300">{project.gerenteObra}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleViewProject5D(project.name)}
                        className="w-full py-2.5 bg-[#101b38] hover:bg-orange-600 hover:text-white text-orange-400 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Ver Detalhes & Engenharia 5D
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUPRIMENTOS Page */}
          {activeTab === 'suprimentos' && (
            <SuprimentosDashboard 
              dateRange={dateRange}
              suprimentosData={suprimentosData}
              setIsWeeklyReportModalOpen={setIsWeeklyReportModalOpen}
              setIsPurchaseRequestOpen={setIsPurchaseRequestOpen}
              setIsSavedPurchaseRequestsOpen={setIsSavedPurchaseRequestsOpen}
            />
          )}

          {isPurchaseRequestOpen && <PurchaseRequestModal onClose={() => setIsPurchaseRequestOpen(false)} />}
          {isSavedPurchaseRequestsOpen && <SavedPurchaseRequestsModal onClose={() => setIsSavedPurchaseRequestsOpen(false)} />}
          {isWeeklyReportModalOpen && <WeeklyReportModal onClose={() => setIsWeeklyReportModalOpen(false)} snapshot={baseSnapshot} dateRange={dateRange} />}

          {/* RH Page */}
          {activeTab === 'rh' && (
            <div className="p-6 flex flex-col gap-6 animate-fade-in text-slate-300">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-white tracking-wider uppercase">Gestão de Recursos Humanos</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {rhData ? `${rhData.totalUsuarios} usuários ativos no ERP · ${rhData.usuariosObras} em obras · ${rhData.usuariosCompras} em compras` : 'Carregando dados do Sienge...'}
                  </p>
                </div>
                <span className="text-xs bg-[#122240] text-orange-400 font-bold px-3 py-1 rounded-md border border-orange-500/20">
                  ERP Sienge — Dados em Tempo Real
                </span>
              </div>

              {/* Personnel stats */}
              <div data-testid="top-cards-rh" className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { title: 'USUÁRIOS ERP ATIVOS', val: rhData ? `${rhData.totalUsuarios} usuários` : '—', desc: 'Registros ativos no Sienge', icon: Users },
                  { title: 'RESPONSÁVEIS POR OBRAS', val: rhData ? `${rhData.usuariosObras} usuários` : '—', desc: 'Com vínculo a empreendimentos', icon: HardHat },
                  { title: 'COMPRADORES ATIVOS', val: rhData ? `${rhData.usuariosCompras} usuários` : '—', desc: 'Com pedidos de compra', icon: Award },
                  { title: 'CONTAS BANCÁRIAS', val: snapshot ? `${snapshot.financeiro.datasets?.contasCorrentes?.total ?? 0} contas` : '—', desc: 'Integradas ao ERP', icon: Clock }
                ].map((stat, idx) => {
                  const Icon = stat.icon;
                  return (
                    <div key={idx} className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 flex items-center justify-between shadow-md">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">{stat.title}</span>
                        <span className="text-base font-black text-white mt-1">{stat.val}</span>
                        <span className="text-[10px] text-slate-500 font-semibold">{stat.desc}</span>
                      </div>
                      <div className="p-2 bg-orange-600/10 text-orange-400 border border-orange-500/10 rounded-lg shrink-0">
                        <Icon size={16} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Usuários reais do ERP */}
              {rhData && (
                <div className="bg-[#0b1329] border border-slate-800 rounded-xl overflow-hidden p-5 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Usuários Registrados no ERP Sienge</h3>
                    <span className="text-[10px] font-mono text-slate-500 font-bold">
                      Sincronizado em {new Date(rhData.fetchedAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-medium border-collapse">
                      <thead>
                        <tr className="bg-slate-900/40 text-slate-500 border-b border-slate-800 uppercase tracking-wider text-[10px] font-bold">
                          <th className="py-2.5 px-4">Usuário</th>
                          <th className="py-2.5 px-3">Atuação</th>
                          <th className="py-2.5 px-3">Última Obra / Pedido</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-slate-300">
                        {rhData.usuarios.map((u, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/20 transition-colors">
                            <td className="py-2.5 px-4 font-semibold">{u.nome}</td>
                            <td className="py-2.5 px-3">
                              <div className="flex gap-1 flex-wrap">
                                {u.fontes.includes('obras') && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">Obras</span>
                                )}
                                {u.fontes.includes('compras') && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">Compras</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-400 max-w-xs truncate">
                              {u.ultimaObra ?? (u.ultimoPedido ? `Pedido #${u.ultimoPedido}` : '—')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* QUALIDADE Page */}
          {activeTab === 'qualidade' && (
            <div className="p-6 flex flex-col gap-6 animate-fade-in text-slate-300">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-white tracking-wider uppercase">Garantia e Gestão de Qualidade</h2>
                  <p className="text-xs text-slate-500 mt-1">Auditorias, PBQP-H, ensaios tecnológicos e conformidades.</p>
                </div>
                <span className="text-xs bg-[#122240] text-orange-400 font-bold px-3 py-1 rounded-md border border-orange-500/20">
                  Certificação ISO 9001 e PBQP-H Nível A
                </span>
              </div>

              <div data-testid="top-cards-qualidade" className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* PBQP-H indicators */}
                <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-slate-800 pb-2 mb-4 flex items-center gap-2">
                    <Award size={14} className="text-orange-500" />
                    Auditoria PBQP-H
                  </h3>
                  <div className="flex flex-col gap-3 flex-1 justify-center">
                    {[
                      { item: 'Conformidade de Materiais', rate: 97.4 },
                      { item: 'Controle Tecnológico Concreto', rate: 100.0 },
                      { item: 'Rastreabilidade de Ensaios', rate: 95.8 },
                      { item: 'Qualificação de Fornecedores', rate: 91.2 }
                    ].map((row, idx) => (
                      <div key={idx} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-400">{row.item}</span>
                          <span className="text-emerald-400 font-mono">{row.rate.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${row.rate}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Concrete testing logs */}
                <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col md:col-span-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-slate-800 pb-2 mb-4">
                    Últimos Ensaios de Compressão de Concreto (Fck)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-medium border-collapse">
                      <thead>
                        <tr className="bg-slate-900/40 text-slate-500 border-b border-slate-800 uppercase tracking-wider text-[9px] font-bold">
                          <th className="py-2 px-3">Obra / Local</th>
                          <th className="py-2 px-2">Idade</th>
                          <th className="py-2 px-2 text-right">Fck Projetado</th>
                          <th className="py-2 px-2 text-right">Fck Obtido</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-slate-300">
                        {[
                          { loc: 'Escola Dinâmica - Laje 1º Pav.', age: '28 dias', proj: '30 MPa', obt: '34.2 MPa', status: 'Aprovado' },
                          { loc: 'Edifício Sol - Estacas Fund.', age: '28 dias', proj: '40 MPa', obt: '42.8 MPa', status: 'Aprovado' },
                          { loc: 'Galpão Sul - Piso Industrial', age: '7 dias', proj: '35 MPa', obt: '28.1 MPa', status: 'Aguardando' },
                          { loc: 'Escola Dinâmica - Pilares', age: '28 dias', proj: '30 MPa', obt: '31.5 MPa', status: 'Aprovado' }
                        ].map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/20 text-slate-200 transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-[11px]">{row.loc}</td>
                            <td className="py-2.5 px-2 text-slate-400 text-[11px]">{row.age}</td>
                            <td className="py-2.5 px-2 text-right font-mono text-slate-400 text-[11px]">{row.proj}</td>
                            <td className="py-2.5 px-2 text-right font-mono text-[11px] font-bold text-white">{row.obt}</td>
                            <td className="py-2.5 px-3 text-right">
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                                row.status === 'Aprovado' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-500/10 text-slate-400'
                              }`}>
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* RELATÓRIOS Page */}
          {activeTab === 'relatorios' && (
            <div className="p-6 flex flex-col gap-6 animate-fade-in text-slate-300">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-white tracking-wider uppercase">Central de Relatórios Executivos</h2>
                  <p className="text-xs text-slate-500 mt-1">Exportação de planilhas e relatórios consolidados em tempo real.</p>
                </div>
                <span className="text-xs bg-[#122240] text-orange-400 font-bold px-3 py-1 rounded-md border border-orange-500/20">
                  Gerador BI Automatizado
                </span>
              </div>

              <div data-testid="top-cards-relatorios" className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { title: 'Status Físico-Financeiro', format: 'PDF / XLSX', size: '2.4 MB', desc: 'Relatório Curva S e prazos.' },
                  { title: 'Consolidado Compras', format: 'PDF / CSV', size: '1.8 MB', desc: 'Relação de insumos e cotações.' },
                  { title: 'Fechamento de Caixa', format: 'XLSX Only', size: '4.1 MB', desc: 'Entradas e saídas de obras.' },
                  { title: 'Boletim Diário de Obra', format: 'PDF Document', size: '12.5 MB', desc: 'Relatório fotográfico integral.' }
                ].map((rep, idx) => (
                  <div key={idx} className="bg-[#0b1329] border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col justify-between h-44 hover:border-orange-500/40 transition-colors">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] text-orange-400 font-mono font-bold tracking-widest uppercase">{rep.format}</span>
                        <span className="text-[9px] text-slate-500 font-mono">{rep.size}</span>
                      </div>
                      <h4 className="text-xs font-bold text-white mt-1.5 uppercase tracking-wider">{rep.title}</h4>
                      <p className="text-[11px] text-slate-500 leading-normal mt-1">{rep.desc}</p>
                    </div>
                    <button className="w-full mt-4 py-2 bg-[#101b38] hover:bg-orange-600 hover:text-white rounded-lg text-[10px] font-bold text-orange-400 uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 border border-slate-800 cursor-pointer">
                      <Download size={12} />
                      Baixar Relatório
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
