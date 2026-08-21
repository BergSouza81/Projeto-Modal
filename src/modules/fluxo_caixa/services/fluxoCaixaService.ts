import { SiengeBancoSnapshot } from '../../../bancoData';
import { parseISO, isAfter, isBefore, format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface CashFlowData {
  newKpis: {
    saldoInicial: string;
    entradasPrevistas: string;
    saidasPrevistas: string;
    saldoPrevisto: string;
    recebimentosHoje: string;
    pagamentosHoje: string;
    saldoDisponivel: string;
    necessidadeCaixa: string;
  };
  dailyTable: Array<{ data: string; entradas: number; saidas: number; saldoDia: number; saldoAcumulado: number }>;
  weeklyTable: Array<{ semana: string; entradas: number; saidas: number; resultado: number; saldo: number }>;
  monthlyTable: Array<{ mes: string; entradas: number; saidas: number; resultado: number; saldo: number }>;
  
  passadoFuturoChart: Array<{ period: string; entradas: number; saidas: number; saldo: number }>;
  projecao90dChart: Array<{ day: string; saldo: number }>;
  
  aging: {
    receber: { vencidas: number; d30: number; d60: number; d90: number; d90plus: number };
    pagar: { vencidas: number; d30: number; d60: number; d90: number; d90plus: number };
  };

  indicadores: {
    liquidezCorrente: string;
    disponibilidade: string;
    saldoMedio: string;
    burnRate: string;
    runway: string;
  };

  kpis: any;
  bankAccounts: any;
  chartData: any;
  curvaSData: any;
  agingData: any;
  distribuicaoSaidas: any;
  tableData: any;
  porPeriodoData: Array<{ periodo: string; centroCusto: string; banco: string; previstoReceber: string; previstoGastar: string; saldoPrevisto: string; gastosRecorrentes: string }>;
  acumuladoDiaData: Array<{ data: string; saldoAnterior: string; entradasDia: string; saidasDia: string; saldoFinal: string }>;
  caixaKpis: {
    totalPrevistoReceber: string;
    totalPrevistoGastar: string;
    saldoProjetado: string;
    totalGastosRecorrentes: string;
    dinamica: Array<{ centroCusto: string; saldoInicial: string; disponivel: string; entradas: string; saidas: string; saldoFinal: string; limite: string }>;
  };
}

export function buildCashFlowData(snapshot: any, startDateStr?: string, endDateStr?: string, filters?: any): CashFlowData {
  
  const financeiro = snapshot?.financeiro?.datasets || {};
  
  // Real data parsing from Sienge payload using actual endpoints
  const receivablesRaw = [
    ...(financeiro.contasReceberParcelas?.items || []),
    ...(financeiro.contasReceberOperacional?.items || []),
    ...(snapshot?.receivables?.items || [])
  ];

  const payablesRaw = [
    ...(financeiro.contasPagarParcelas?.items || []),
    ...(financeiro.notasFiscaisCompra?.items || []),
    ...(snapshot?.payables?.items || [])
  ];

  // Função auxiliar para filtrar por empresa e obra
  const itemMatchesFilters = (item: any, filters: any): boolean => {
    if (!filters || (!filters.empresa && !filters.obra)) return true;
    let matchesEmpresa = true;
    let matchesObra = true;
    const itemStr = JSON.stringify(item).toLowerCase();

    if (filters.empresa && filters.empresa !== 'Todas' && filters.empresa !== 'Todas as Empresas') {
      matchesEmpresa = itemStr.includes(filters.empresa.toLowerCase());
    }
    if (filters.obra && filters.obra !== 'Todas' && filters.obra !== 'Todas as Obras') {
      matchesObra = itemStr.includes(filters.obra.toLowerCase());
    }
    return matchesEmpresa && matchesObra;
  };

  // Remove duplicatas e aplica os filtros de empresa/obra
  const recMap = new Map();
  receivablesRaw.forEach(r => {
    if (!itemMatchesFilters(r, filters)) return;
    const id = r.id || r.documentId || r.movementId;
    if (id) recMap.set(id, r);
    else recMap.set(Math.random(), r);
  });
  const receivables = Array.from(recMap.values());

  const payMap = new Map();
  payablesRaw.forEach(p => {
    if (!itemMatchesFilters(p, filters)) return;
    const id = p.id || p.documentId || p.movementId || p.billId || p.sequentialNumber;
    if (id) payMap.set(id, p);
    else payMap.set(Math.random(), p);
  });
  const payables = Array.from(payMap.values());

  const movements = snapshot?.movements?.items || [];
  const balances = snapshot?.financeiro?.datasets?.saldosContas?.items || snapshot?.balances?.items || [];

  const today = new Date();
  
  let saldoInicial = 0;
  // Fallback: sum current balances if available
  balances.forEach((b: any) => saldoInicial += (b.balance || 0));

  let currFilterStart: Date | null = null;
  let currFilterEnd: Date | null = null;
  if (startDateStr && endDateStr) {
    currFilterStart = parseISO(startDateStr);
    currFilterEnd = parseISO(endDateStr);
  }

  // Calculate historical net cash flow to represent saldoInicial
  // Assuming beginning of year balance is 0 since we have no bank balance data from API
  if (currFilterStart) {
    let histEntradas = 0;
    let histSaidas = 0;

    receivables.forEach((r: any) => {
      const dueStr = r.dueDate || r.date || r.movementDate;
      if (dueStr) {
        const due = parseISO(dueStr);
        if (isBefore(due, currFilterStart)) {
          histEntradas += (r.amount || r.value || r.totalValue || r.totalAmount || 0);
        }
      }
    });

    payables.forEach((p: any) => {
      const dueStr = p.dueDate || p.date || p.movementDate;
      if (dueStr) {
        const due = parseISO(dueStr);
        if (isBefore(due, currFilterStart)) {
          histSaidas += (p.amount || p.value || p.totalValue || p.totalAmount || 0);
        }
      }
    });

    saldoInicial = histEntradas - histSaidas;
  }

  let entradasPrev = 0;
  let recebimentosHoje = 0;
  let agingReceber = { vencidas: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };

  receivables.forEach((r: any) => {
    const amount = r.balance || r.amount || r.valor || r.value || 0;
    if (amount === 0) return;
    
    const dueDateStr = r.dueDate || r.date || r.issueDate;
    if (dueDateStr) {
      const due = parseISO(dueDateStr);
      
      // Only count in entradasPrev se estiver no filtro de datas
      if (currFilterStart && currFilterEnd) {
        if (!isBefore(due, currFilterStart) && !isAfter(due, currFilterEnd)) {
          entradasPrev += amount;
        }
      } else {
        entradasPrev += amount;
      }

      const diff = differenceInDays(due, today);
      if (diff === 0) recebimentosHoje += amount;
      
      if (diff < 0) agingReceber.vencidas += amount;
      else if (diff <= 30) agingReceber.d30 += amount;
      else if (diff <= 60) agingReceber.d60 += amount;
      else if (diff <= 90) agingReceber.d90 += amount;
      else agingReceber.d90plus += amount;
    }
  });

  let saidasPrev = 0;
  let pagamentosHoje = 0;
  let agingPagar = { vencidas: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };

  payables.forEach((p: any) => {
    const amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
    if (amount === 0) return;
    
    const dueDateStr = p.dueDate || p.date || p.issueDate || p.movementDate;
    if (dueDateStr) {
      const due = parseISO(dueDateStr);
      
      // Only count in saidasPrev se estiver no filtro de datas
      if (currFilterStart && currFilterEnd) {
        if (!isBefore(due, currFilterStart) && !isAfter(due, currFilterEnd)) {
          saidasPrev += amount;
        }
      } else {
        saidasPrev += amount;
      }

      const diff = differenceInDays(due, today);
      if (diff === 0) pagamentosHoje += amount;
      
      if (diff < 0) agingPagar.vencidas += amount;
      else if (diff <= 30) agingPagar.d30 += amount;
      else if (diff <= 60) agingPagar.d60 += amount;
      else if (diff <= 90) agingPagar.d90 += amount;
      else agingPagar.d90plus += amount;
    }
  });

  const fmt = (val: number) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

  const newKpis = {
    saldoInicial: fmt(saldoInicial),
    entradasPrevistas: fmt(entradasPrev),
    saidasPrevistas: fmt(saidasPrev),
    saldoPrevisto: fmt(saldoInicial + entradasPrev - saidasPrev),
    recebimentosHoje: fmt(recebimentosHoje),
    pagamentosHoje: fmt(pagamentosHoje),
    saldoDisponivel: fmt(saldoInicial + recebimentosHoje - pagamentosHoje),
    necessidadeCaixa: fmt(Math.abs(Math.min(0, saldoInicial + entradasPrev - saidasPrev)))
  };

  const ccMap = new Map<string, { entradas: number, saidas: number }>();


  const dailyTable: Array<{ data: string; entradas: number; saidas: number; saldoDia: number; saldoAcumulado: number }> = [];
  const acumuladoDiaData: Array<{ data: string; saldoAnterior: string; entradasDia: string; saidasDia: string; saldoFinal: string }> = [];
  const weeklyTable: Array<{ semana: string; entradas: number; saidas: number; resultado: number; saldo: number }> = [];
  const monthlyTable: Array<{ mes: string; entradas: number; saidas: number; resultado: number; saldo: number }> = [];
  
  if (currFilterStart && currFilterEnd) {
    let currentBalance = saldoInicial;
    const dailyMap = new Map();
    
    receivables.forEach((r: any) => {
      const amount = r.balance || r.amount || r.valor || r.value || 0;
      const d = (r.dueDate || r.date || r.issueDate)?.split('T')[0];
      if (d) {
        const ex = dailyMap.get(d) || { entradas: 0, saidas: 0 };
        ex.entradas += amount;
        dailyMap.set(d, ex);
        
        // Populate ccMap
        const ccName = r.costCenter || r.obra || 'Outros';
        const cc = ccMap.get(ccName) || { entradas: 0, saidas: 0 };
        cc.entradas += amount;
        ccMap.set(ccName, cc);
      }
    });

    payables.forEach((p: any) => {
      const amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
      const d = (p.dueDate || p.date || p.issueDate || p.movementDate)?.split('T')[0];
      if (d) {
        const ex = dailyMap.get(d) || { entradas: 0, saidas: 0 };
        ex.saidas += amount;
        dailyMap.set(d, ex);
        
        // Populate ccMap
        const ccName = p.costCenter || p.obra || 'Outros';
        const cc = ccMap.get(ccName) || { entradas: 0, saidas: 0 };
        cc.saidas += amount;
        ccMap.set(ccName, cc);
      }
    });

    let loopDate = currFilterStart;
    const weeksMap = new Map();
    const monthsMap = new Map();

    while (!isAfter(loopDate, currFilterEnd)) {
       const dateStr = format(loopDate, 'yyyy-MM-dd');
       const dayData = dailyMap.get(dateStr) || { entradas: 0, saidas: 0 };
       const previousBalance = currentBalance;
       
       currentBalance += (dayData.entradas - dayData.saidas);
       
       dailyTable.push({
         data: format(loopDate, 'dd/MM'),
         entradas: dayData.entradas,
         saidas: dayData.saidas,
         saldoDia: dayData.entradas - dayData.saidas,
         saldoAcumulado: currentBalance
       });

       acumuladoDiaData.push({
         data: format(loopDate, 'dd/MM/yyyy'),
         saldoAnterior: fmt(previousBalance),
         entradasDia: fmt(dayData.entradas),
         saidasDia: fmt(dayData.saidas),
         saldoFinal: fmt(currentBalance)
       });

       const weekStr = `Semana ${Math.ceil(loopDate.getDate() / 7)} - ${format(loopDate, 'MMM', { locale: ptBR })}`;
       const wk = weeksMap.get(weekStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
       wk.entradas += dayData.entradas;
       wk.saidas += dayData.saidas;
       wk.resultado = wk.entradas - wk.saidas;
       wk.saldo = currentBalance;
       weeksMap.set(weekStr, wk);

       // Aggregate Monthly
       const monthStr = format(loopDate, 'MMM/yyyy', { locale: ptBR });
       const mo = monthsMap.get(monthStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
       mo.entradas += dayData.entradas;
       mo.saidas += dayData.saidas;
       mo.resultado = mo.entradas - mo.saidas;
       mo.saldo = currentBalance;
       monthsMap.set(monthStr, mo);
       
       loopDate = addDays(loopDate, 1);
    }

    weeksMap.forEach((val, key) => weeklyTable.push({ semana: key, ...val }));
    monthsMap.forEach((val, key) => monthlyTable.push({ mes: key, ...val }));
  }

  const passadoFuturoChart = [
    { period: format(today, 'MMM/yy', { locale: ptBR }), entradas: 0, saidas: 0, saldo: saldoInicial }
  ];

  const projecao90dChart = [
    { day: 'Hoje', saldo: saldoInicial },
    { day: '+30 dias', saldo: saldoInicial + agingReceber.d30 - agingPagar.d30 },
    { day: '+60 dias', saldo: saldoInicial + agingReceber.d60 - agingPagar.d60 },
    { day: '+90 dias', saldo: saldoInicial + agingReceber.d90 - agingPagar.d90 },
  ];

  const indicadores = {
    liquidezCorrente: saidasPrev > 0 ? (saldoInicial / saidasPrev).toFixed(2).replace('.', ',') : '0,00',
    disponibilidade: fmt(saldoInicial),
    saldoMedio: fmt(saldoInicial),
    burnRate: fmt(saidasPrev > 0 ? saidasPrev : 0),
    runway: saidasPrev > 0 ? `${(saldoInicial / saidasPrev).toFixed(1).replace('.', ',')} meses` : '0,0 meses'
  };

  const periodoName = (startDateStr && endDateStr) ? `${format(parseISO(startDateStr), 'dd/MM')} a ${format(parseISO(endDateStr), 'dd/MM/yyyy')}` : 'Período Atual';
  
  const porPeriodoData: any[] = [];
  ccMap.forEach((data, name) => {
    porPeriodoData.push({
      periodo: periodoName,
      centroCusto: name,
      banco: 'Santander', // Placeholder ou pegar da bankAccounts real no futuro
      previstoReceber: data.entradas.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
      previstoGastar: data.saidas.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
      saldoPrevisto: (data.entradas - data.saidas).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
      gastosRecorrentes: '0,00'
    });
  });

  const caixaKpis = {
    totalPrevistoReceber: newKpis.entradasPrevistas.replace('R$ ', ''),
    totalPrevistoGastar: newKpis.saidasPrevistas.replace('R$ ', ''),
    saldoProjetado: newKpis.saldoPrevisto.replace('R$ ', ''),
    totalGastosRecorrentes: '0,00',
    dinamica: []
  };

  return {
    newKpis,
    dailyTable,
    weeklyTable,
    monthlyTable,
    passadoFuturoChart,
    projecao90dChart,
    aging: { receber: agingReceber, pagar: agingPagar },
    indicadores,
    
    // OLD FALLBACK PROPERTIES
    kpis: {},
    bankAccounts: [],
    chartData: [],
    curvaSData: [],
    agingData: [],
    distribuicaoSaidas: [],
    tableData: [],
    porPeriodoData,
    acumuladoDiaData,
    caixaKpis
  };
}
