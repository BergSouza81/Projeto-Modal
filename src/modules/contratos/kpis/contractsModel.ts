import { Project5DDetails } from '../../../types';

export type ContractsInsights = {
  blocos: {
    receitaContratadaTotal: number;
    receitaExecutada: number;
    backlog: number;
    receitaProjetada90Dias: number;
    margemMedia: number;
    tendenciaMensal: number;
  };
  risco: {
    contratosAltoRisco: number;
    concentracaoTop3Orgaos: Array<{ nome: string; valor: number; percentual: number }>;
    valorVencendo60Dias: number;
    orgaosComAtrasoRecorrente: number;
  };
  performance: {
    receitaPorUf: Array<{ uf: string; valor: number; percentual: number; contratos: number }>;
    receitaPorTipo: Array<{ tipo: string; valor: number; percentual: number }>;
    crescimentoMensal: Array<{ mes: string; valor: number; percentual: number }>;
    ticketMedio: number;
  };
  estrategia: {
    scoreMedioCarteira: number;
    previsaoCaixa: number;
    indiceRenovacao: number;
    percentualAditivado: number;
  };
  detalheSelecionado: {
    numeroContrato: string;
    orgao: string;
    valorTotal: number;
    executado: number;
    saldo: number;
    scoreRisco: number;
    status: string;
    progresso: number;
  };
  alertas: Array<{ severity: 'warning' | 'critical' | 'info'; text: string }>;
};

export type ContractsMonthlySeries = Array<{ mes: string; total: number }>;

export type ContractsCustomer = {
  name: string;
  fantasyName?: string | null;
  tradeName?: string | null;
  state?: string | null;
  addresses?: Array<{ state?: string | null }>;
};

export type ContractsSnapshot = {
  clientes: { items?: ContractsCustomer[] };
};

function formatBrDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) {
    return null;
  }

  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatMillionsOrThousands(value: number) {
  const miValue = value / 1_000_000;
  const absMi = Math.abs(miValue);
  if (absMi >= 1) {
    const unidade = absMi >= 2 ? 'Milhões' : 'Milhão';
    return `R$ ${miValue.toFixed(2).replace('.', ',')} ${unidade}`;
  }

  const mil = Math.round(value / 1_000);
  return `R$ ${mil.toLocaleString('pt-BR')} Mil`;
}

function normalizeLookupText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function getCustomerState(customer: ContractsCustomer) {
  const candidateStates = [customer.state, customer.addresses?.[0]?.state];
  return candidateStates.find(state => Boolean(state && state.trim()))?.trim().toUpperCase() || '';
}

function getCustomerLookupNames(customer: ContractsCustomer) {
  return [customer.name, customer.fantasyName, customer.tradeName]
    .filter((value): value is string => Boolean(value && value.trim()))
    .map(value => normalizeLookupText(value));
}

function findCustomerStateByProjectName(projectName: string, customers: ContractsCustomer[]) {
  const normalizedProjectName = normalizeLookupText(projectName);

  for (const customer of customers) {
    const state = getCustomerState(customer);
    if (!state) {
      continue;
    }

    for (const candidate of getCustomerLookupNames(customer)) {
      if (candidate === normalizedProjectName || candidate.includes(normalizedProjectName) || normalizedProjectName.includes(candidate)) {
        return state;
      }
    }
  }

  return '';
}

export function getProjectProgress(project: Project5DDetails) {
  if (project.cronograma.length === 0) {
    return 0;
  }

  return project.cronograma.reduce((sum, etapa) => sum + etapa.concluido, 0) / project.cronograma.length;
}

export function getProjectExecutedValue(project: Project5DDetails) {
  return project.valorContratado * (getProjectProgress(project) / 100);
}

export function getProjectRealCost(project: Project5DDetails) {
  return project.custosEtapa.reduce((sum, etapa) => sum + etapa.realizado, 0);
}

export function getProjectMargin(project: Project5DDetails) {
  if (project.valorContratado === 0) {
    return 0;
  }

  return ((project.valorContratado - getProjectRealCost(project)) / project.valorContratado) * 100;
}

export function getProjectRiskScore(project: Project5DDetails) {
  const progressPenalty = (100 - getProjectProgress(project)) * 0.32;
  const delayPenalty = project.datas.atrasoDias * 1.8;
  const marginPenalty = Math.max(0, -getProjectMargin(project)) * 0.45;
  return Math.round(clampNumber(100 - progressPenalty - delayPenalty - marginPenalty, 0, 100));
}

function getProjectDueDate(project: Project5DDetails) {
  return formatBrDate(project.datas.terminoPrevisto);
}

export function buildContractsInsights(
  projects: Project5DDetails[],
  customers: ContractsCustomer[],
  monthlySeries: ContractsMonthlySeries,
  selectedProject: Project5DDetails,
): ContractsInsights {
  const projectMetrics = projects.map(project => {
    const progresso = getProjectProgress(project);
    const receitaExecutada = getProjectExecutedValue(project);
    const margem = getProjectMargin(project);
    const scoreRisco = getProjectRiskScore(project);
    const vencimento = getProjectDueDate(project);
    const isAditivado = project.custosEtapa.some(item => item.desvio > 0) || project.datas.atrasoDias > 0;

    return {
      project,
      progresso,
      receitaExecutada,
      margem,
      scoreRisco,
      vencimento,
      isAditivado,
    };
  });

  const receitaContratadaTotal = projectMetrics.reduce((sum, item) => sum + item.project.valorContratado, 0);
  const receitaExecutada = projectMetrics.reduce((sum, item) => sum + item.receitaExecutada, 0);
  const backlog = Math.max(0, receitaContratadaTotal - receitaExecutada);
  const receitaProjetada90Dias = receitaExecutada + backlog * 0.35;
  const margemMedia = projectMetrics.length === 0
    ? 0
    : projectMetrics.reduce((sum, item) => sum + item.margem, 0) / projectMetrics.length;
  const tendenciaMensal = monthlySeries.length >= 2
    ? (() => {
      const last = monthlySeries.at(-1)?.total ?? 0;
      const previous = monthlySeries.at(-2)?.total ?? 0;
      return previous > 0 ? ((last - previous) / previous) * 100 : 12;
    })()
    : 12;

  const contractsByClient = new Map<string, number>();
  const orgDelayCounts = new Map<string, number>();
  const typeTotals = new Map<string, number>();
  const ufTotals = new Map<string, { valor: number; contratos: number }>();
  const customerStateBuckets = new Map<string, number>();

  for (const customer of customers) {
    const state = getCustomerState(customer);
    if (state) {
      customerStateBuckets.set(state, (customerStateBuckets.get(state) ?? 0) + 1);
    }
  }

  for (const item of projectMetrics) {
    const { project } = item;
    contractsByClient.set(project.cliente, (contractsByClient.get(project.cliente) ?? 0) + project.valorContratado);
    typeTotals.set(project.tipo, (typeTotals.get(project.tipo) ?? 0) + project.valorContratado);

    const state = findCustomerStateByProjectName(project.cliente, customers);
    const uf = state || 'Sem UF';
    ufTotals.set(uf, {
      valor: (ufTotals.get(uf)?.valor ?? 0) + project.valorContratado,
      contratos: (ufTotals.get(uf)?.contratos ?? 0) + 1,
    });

    if (project.datas.atrasoDias > 0) {
      orgDelayCounts.set(project.cliente, (orgDelayCounts.get(project.cliente) ?? 0) + 1);
    }
  }

  if (ufTotals.size === 0) {
    const stateEntries = [...customerStateBuckets.entries()];
    const totalCustomers = stateEntries.reduce((sum, [, count]) => sum + count, 0);
    if (totalCustomers > 0) {
      for (const [state, count] of stateEntries) {
        ufTotals.set(state, {
          valor: receitaContratadaTotal * (count / totalCustomers),
          contratos: count,
        });
      }
    }
  }

  const topOrgTotals = [...contractsByClient.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3);
  const concentracaoTop3 = topOrgTotals.map(([nome, valor]) => ({
    nome,
    valor,
    percentual: receitaContratadaTotal === 0 ? 0 : (valor / receitaContratadaTotal) * 100,
  }));

  const valorVencendo60Dias = projectMetrics
    .filter(item => {
      if (!item.vencimento) {
        return false;
      }

      const today = new Date();
      const in60Days = new Date(today);
      in60Days.setDate(in60Days.getDate() + 60);
      return item.vencimento >= today && item.vencimento <= in60Days;
    })
    .reduce((sum, item) => sum + item.project.valorContratado, 0);

  const orgaosComAtrasoRecorrente = [...orgDelayCounts.values()].filter(count => count >= 1).length;
  const contratosAltoRisco = projectMetrics.filter(item => item.scoreRisco >= 70).length;
  const scoreMedioCarteira = projectMetrics.length === 0
    ? 0
    : projectMetrics.reduce((sum, item) => sum + item.scoreRisco, 0) / projectMetrics.length;
  const previsaoCaixa = backlog * 0.42;
  const indiceRenovacao = projectMetrics.length === 0
    ? 0
    : projectMetrics.filter(item => item.progresso >= 75 && item.scoreRisco < 55).length / projectMetrics.length * 100;
  const percentualAditivado = projectMetrics.length === 0
    ? 0
    : projectMetrics.filter(item => item.isAditivado).length / projectMetrics.length * 100;

  const ticketMedio = projectMetrics.length === 0 ? 0 : receitaContratadaTotal / projectMetrics.length;

  const receitaPorUf = [...ufTotals.entries()]
    .map(([uf, info]) => ({
      uf,
      valor: info.valor,
      contratos: info.contratos,
      percentual: receitaContratadaTotal === 0 ? 0 : (info.valor / receitaContratadaTotal) * 100,
    }))
    .sort((left, right) => right.valor - left.valor);

  const receitaPorTipo = [...typeTotals.entries()]
    .map(([tipo, valor]) => ({
      tipo,
      valor,
      percentual: receitaContratadaTotal === 0 ? 0 : (valor / receitaContratadaTotal) * 100,
    }))
    .sort((left, right) => right.valor - left.valor);

  const crescimentoMensal = monthlySeries.map((item, index) => {
    const previous = monthlySeries[index - 1]?.total ?? 0;
    const percentual = previous > 0 ? ((item.total - previous) / previous) * 100 : (index === 0 ? 0 : 12);
    return {
      mes: item.mes,
      valor: item.total,
      percentual,
    };
  });

  const selectedMetrics = projectMetrics.find(item => item.project.id === selectedProject.id) ?? projectMetrics[0];
  const selectedContrato = selectedMetrics?.project ?? selectedProject;
  const selectedExecutado = selectedMetrics?.receitaExecutada ?? getProjectExecutedValue(selectedProject);
  const selectedSaldo = Math.max(0, selectedContrato.valorContratado - selectedExecutado);
  const selectedScore = selectedMetrics?.scoreRisco ?? getProjectRiskScore(selectedProject);
  const selectedStatus = selectedScore >= 70 ? 'Alto risco' : selectedScore >= 45 ? 'Atenção' : 'Saudável';

  const alertas = [
    contratosAltoRisco > 0
      ? { severity: 'warning' as const, text: `${contratosAltoRisco} contratos com risco elevado na carteira.` }
      : null,
    valorVencendo60Dias > 0
      ? { severity: 'critical' as const, text: `${formatMillionsOrThousands(valorVencendo60Dias)} vencem nos próximos 60 dias.` }
      : null,
    orgaosComAtrasoRecorrente > 0
      ? { severity: 'warning' as const, text: `${orgaosComAtrasoRecorrente} órgãos apresentam atraso recorrente.` }
      : null,
  ].filter((item): item is { severity: 'warning' | 'critical'; text: string } => item !== null);

  return {
    blocos: {
      receitaContratadaTotal,
      receitaExecutada,
      backlog,
      receitaProjetada90Dias,
      margemMedia,
      tendenciaMensal,
    },
    risco: {
      contratosAltoRisco,
      concentracaoTop3Orgaos: concentracaoTop3,
      valorVencendo60Dias,
      orgaosComAtrasoRecorrente,
    },
    performance: {
      receitaPorUf,
      receitaPorTipo,
      crescimentoMensal,
      ticketMedio,
    },
    estrategia: {
      scoreMedioCarteira,
      previsaoCaixa,
      indiceRenovacao,
      percentualAditivado,
    },
    detalheSelecionado: {
      numeroContrato: selectedContrato.contrato,
      orgao: selectedContrato.cliente,
      valorTotal: selectedContrato.valorContratado,
      executado: selectedExecutado,
      saldo: selectedSaldo,
      scoreRisco: selectedScore,
      status: selectedStatus,
      progresso: selectedMetrics?.progresso ?? getProjectProgress(selectedProject),
    },
    alertas,
  };
}