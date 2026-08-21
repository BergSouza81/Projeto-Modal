import { FinanceTransaction, FinanceIndicator } from '../../../types';
import { SiengeBancoSnapshot, AccountStatement, AccountsPayableInstallment, parseIsoDate, dateInRange, getAccountStatementDate, isAccountStatementOutflow, getAccountStatementAmount, isOpenOrPartialStatus, getInstallmentDueDate, getInstallmentRemainingAmount, getCustoRealEntryDate, isValidCustoRealEntry, getCustoRealEntryScopeId, formatDateBR } from '../../../bancoData';

export type FinanceiroMensalRow = {
  mes: string;
  anoMes: string;
  compras: number;
  pedidos: number;
  projetado: number;
  isProjection: boolean;
};

export function buildFinanceiroMensal(
  snapshot: SiengeBancoSnapshot,
): FinanceiroMensalRow[] {
  const orders = snapshot.compras.items || [];
  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  const installments = (snapshot.financeiro.datasets?.contasPagarParcelas?.items ?? []) as AccountsPayableInstallment[];

  const periodStart = parseIsoDate(snapshot.financeiro.periodoFiltro?.startDate) ?? new Date(new Date().getFullYear(), 0, 1);
  const periodEnd = parseIsoDate(snapshot.financeiro.periodoFiltro?.endDate) ?? new Date(new Date().getFullYear(), 11, 31);
  const startMonth = new Date(periodStart.getFullYear(), periodStart.getMonth(), 1);
  const endMonth = new Date(periodEnd.getFullYear(), periodEnd.getMonth(), 1);

  const orderBuckets = new Map<string, { count: number }>();
  for (const order of orders) {
    if (!order.date) continue;
    const ym = order.date.slice(0, 7);
    const existing = orderBuckets.get(ym) || { count: 0 };
    existing.count += 1;
    orderBuckets.set(ym, existing);
  }

  const expenseBuckets = new Map<string, number>();
  for (const s of statements) {
    const date = getAccountStatementDate(s);
    if (!date || !dateInRange(date, periodStart, periodEnd)) continue;
    if (isAccountStatementOutflow(s)) {
      const ym = (s.date || '').slice(0, 7);
      if (!ym) continue;
      expenseBuckets.set(ym, (expenseBuckets.get(ym) ?? 0) + getAccountStatementAmount(s));
    }
  }

  const projectedBuckets = new Map<string, number>();
  for (const installment of installments) {
    if (!isOpenOrPartialStatus(installment)) continue;
    const dueDate = getInstallmentDueDate(installment);
    if (!dueDate || !dateInRange(dueDate, periodStart, periodEnd)) continue;
    const ym = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}`;
    projectedBuckets.set(ym, (projectedBuckets.get(ym) ?? 0) + getInstallmentRemainingAmount(installment));
  }

  const rows: FinanceiroMensalRow[] = [];
  const cursor = new Date(startMonth);
  const today = new Date();

  while (cursor <= endMonth) {
    const ym = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    rows.push({
      mes: cursor.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      anoMes: ym,
      compras: expenseBuckets.get(ym) ?? 0,
      pedidos: orderBuckets.get(ym)?.count ?? 0,
      projetado: projectedBuckets.get(ym) ?? 0,
      isProjection: cursor > new Date(today.getFullYear(), today.getMonth(), 1),
    });

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return rows;
}

export function buildFluxoCaixaDetalhado(snapshot: SiengeBancoSnapshot) {
  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  const rows = buildFinanceiroMensal(snapshot);

  const expenseByMonth = new Map<string, number>();
  const incomeByMonth = new Map<string, number>();
  for (const s of statements) {
    if (!s.date) continue;
    const ym = s.date.slice(0, 7);
    const amount = getAccountStatementAmount(s);
    if (isAccountStatementOutflow(s)) {
      expenseByMonth.set(ym, (expenseByMonth.get(ym) ?? 0) + amount);
    } else {
      incomeByMonth.set(ym, (incomeByMonth.get(ym) ?? 0) + amount);
    }
  }

  return rows.map(r => {
    const entradas = Math.round(incomeByMonth.get(r.anoMes) ?? 0);
    const saidas = Math.round(expenseByMonth.get(r.anoMes) ?? 0);
    const saldoReal = entradas - saidas;
    const saldoProjetado = Math.round(entradas - (r.projetado || 0));

    return {
      mes: `${r.mes}/${r.anoMes.slice(0, 4)}`,
      entradas,
      saidas,
      saldoProjetado,
      saldoReal,
      isProjection: r.isProjection,
    };
  });
}

export type FinanceDateRange = {
  startDate: string;
  endDate: string;
};

function resolveFinanceDateRange(snapshot: SiengeBancoSnapshot, range?: FinanceDateRange) {
  const fromParamStart = parseIsoDate(range?.startDate);
  const fromParamEnd = parseIsoDate(range?.endDate);
  if (fromParamStart && fromParamEnd) {
    return {
      start: new Date(fromParamStart.getFullYear(), fromParamStart.getMonth(), fromParamStart.getDate(), 0, 0, 0, 0),
      end: new Date(fromParamEnd.getFullYear(), fromParamEnd.getMonth(), fromParamEnd.getDate(), 23, 59, 59, 999),
    };
  }

  const periodStart = parseIsoDate(snapshot.financeiro.periodoFiltro?.startDate);
  const periodEnd = parseIsoDate(snapshot.financeiro.periodoFiltro?.endDate);
  if (periodStart && periodEnd) {
    return {
      start: new Date(periodStart.getFullYear(), periodStart.getMonth(), periodStart.getDate(), 0, 0, 0, 0),
      end: new Date(periodEnd.getFullYear(), periodEnd.getMonth(), periodEnd.getDate(), 23, 59, 59, 999),
    };
  }

  const today = new Date();
  const threeMonthsAgo = new Date(today);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
  return {
    start: threeMonthsAgo,
    end: today,
  };
}

export function buildIndicadoresFinanceiros(snapshot: SiengeBancoSnapshot, range?: FinanceDateRange): FinanceIndicator[] {
  const checkingAccounts = snapshot.financeiro.datasets?.contasCorrentes?.items ?? [];
  const companyCount = new Set(checkingAccounts.map(a => a.companyId)).size;
  const orders = snapshot.compras.items ?? [];
  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  const custoRealEntries = (snapshot.financeiro.datasets?.custoReal?.items ?? []) as Record<string, unknown>[];
  const selectedRange = resolveFinanceDateRange(snapshot, range);

  const ordersInRange = orders.filter(order => {
    const orderDate = parseIsoDate(order.date);
    return dateInRange(orderDate, selectedRange.start, selectedRange.end);
  });
  const statementsInRange = statements.filter(statement => {
    const statementDate = getAccountStatementDate(statement);
    return dateInRange(statementDate, selectedRange.start, selectedRange.end);
  });

  let consumoValidado = 0;
  let consumoDescartadoSemVinculo = 0;

  for (const entry of custoRealEntries) {
    const eventDate = getCustoRealEntryDate(entry);
    if (!dateInRange(eventDate, selectedRange.start, selectedRange.end)) {
      continue;
    }

    if (!isValidCustoRealEntry(entry)) {
      continue;
    }

    const scopedId = getCustoRealEntryScopeId(entry);
    if (scopedId === null) {
      consumoDescartadoSemVinculo += 1;
      continue;
    }

    consumoValidado += 1;
  }

  const authorizedPct = ordersInRange.length > 0
    ? parseFloat(((ordersInRange.filter(o => o.authorized).length / ordersInRange.length) * 100).toFixed(1))
    : 0;
  const receitaReal = statementsInRange
    .filter(s => !isAccountStatementOutflow(s))
    .reduce((sum, s) => sum + getAccountStatementAmount(s), 0);
  const saidaReal = statementsInRange
    .filter(isAccountStatementOutflow)
    .reduce((sum, s) => sum + getAccountStatementAmount(s), 0);
  const margemReal = receitaReal === 0 ? 0 : ((receitaReal - saidaReal) / receitaReal) * 100;

  return [
    {
      name: 'Contas correntes integradas',
      value: checkingAccounts.length,
      metaLabel: 'meta: > 0',
      status: checkingAccounts.length > 0 ? 'success' : 'warning' as const,
    },
    {
      name: 'Empresas com contas bancárias',
      value: companyCount,
      metaLabel: 'meta: > 1',
      status: companyCount > 1 ? 'success' : 'warning' as const,
    },
    {
      name: 'Margem operacional real (%)',
      value: parseFloat(margemReal.toFixed(1)),
      metaLabel: 'meta: > 8%',
      status: margemReal >= 8 ? 'success' : 'warning',
    },
    {
      name: 'Pedidos autorizados (%)',
      value: authorizedPct,
      metaLabel: 'meta: > 70%',
      status: authorizedPct >= 70 ? 'success' : 'warning',
    },
    {
      name: 'Consumo de estoque validado (reg.)',
      value: consumoValidado,
      metaLabel: 'vínculo por obra/c.custo',
      status: 'success',
    },
    {
      name: 'Consumo descartado sem vínculo (reg.)',
      value: consumoDescartadoSemVinculo,
      metaLabel: 'meta: 0',
      status: consumoDescartadoSemVinculo === 0 ? 'success' : 'warning',
    },
  ];
}

export function buildUltimasMovimentacoes(snapshot: SiengeBancoSnapshot): FinanceTransaction[] {
  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  return [...statements]
    .filter(s => s.date)
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
    .slice(0, 8)
    .map((s, idx) => ({
      id: String(s.id ?? idx + 1),
      data: formatDateBR(s.date),
      descricao: s.description ?? s.statementTypeNotes ?? s.statementType ?? 'Movimentação financeira',
      valor: getAccountStatementAmount(s),
      tipo: isAccountStatementOutflow(s) ? 'saida' : 'entrada' as const,
    }));
}

export function buildFinanceResults(snapshot: SiengeBancoSnapshot, range?: FinanceDateRange) {
  const selectedRange = resolveFinanceDateRange(snapshot, range);
  const statements = (snapshot.financeiro.datasets?.extratoContas?.items ?? []) as AccountStatement[];
  const installments = (snapshot.financeiro.datasets?.contasPagarParcelas?.items ?? []) as AccountsPayableInstallment[];

  const recent = statements.filter(s => {
    const d = getAccountStatementDate(s);
    return dateInRange(d, selectedRange.start, selectedRange.end);
  });
  const totalReceita3m = recent
    .filter(s => !isAccountStatementOutflow(s))
    .reduce((sum, s) => sum + getAccountStatementAmount(s), 0);
  const totalSaidas3m = recent
    .filter(isAccountStatementOutflow)
    .reduce((sum, s) => sum + getAccountStatementAmount(s), 0);

  const plannedOutflow3m = installments
    .filter(installment => {
      if (!isOpenOrPartialStatus(installment)) return false;
      const due = getInstallmentDueDate(installment);
      return dateInRange(due, selectedRange.start, selectedRange.end);
    })
    .reduce((sum, installment) => sum + getInstallmentRemainingAmount(installment), 0);

  const margemReal = totalReceita3m === 0 ? 0 : ((totalReceita3m - totalSaidas3m) / totalReceita3m) * 100;
  const margemPrevista = totalReceita3m === 0 ? 0 : ((totalReceita3m - plannedOutflow3m) / totalReceita3m) * 100;

  return [
    {
      descricao: 'Receitas realizadas (extrato, últ. 3 meses)',
      previsto: totalReceita3m,
      realizado: totalReceita3m,
      desvio: 0,
      percentualDesvio: 0,
    },
    {
      descricao: 'Saídas realizadas x parcelas previstas (3 meses)',
      previsto: plannedOutflow3m,
      realizado: totalSaidas3m,
      desvio: totalSaidas3m - plannedOutflow3m,
      percentualDesvio: plannedOutflow3m === 0 ? 0 : parseFloat((((totalSaidas3m - plannedOutflow3m) / plannedOutflow3m) * 100).toFixed(1)),
    },
    {
      descricao: 'Margem real x prevista (%)',
      previsto: margemPrevista,
      realizado: margemReal,
      desvio: margemReal - margemPrevista,
      percentualDesvio: margemReal - margemPrevista,
    },
  ];
}
