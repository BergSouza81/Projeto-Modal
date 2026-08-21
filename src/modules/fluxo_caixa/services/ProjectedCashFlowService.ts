import { parseISO, format, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface CashFlowRow {
  label: string;
  category: string;
  type: 'ENTRADA' | 'SAÍDA' | 'TOTAL' | 'SALDO';
  values: Record<string, number>;
  total: number;
  isHeader?: boolean;
  isTotal?: boolean;
}

export interface ProjectedCashFlowData {
  periods: string[];
  rows: CashFlowRow[];
  totalEntradas: Record<string, number>;
  totalSaidas: Record<string, number>;
  resultado: Record<string, number>;
  saldoAcumulado: Record<string, number>;
}

export function buildProjectedCashFlow(
  snapshot: any,
  startDateStr?: string,
  endDateStr?: string,
  viewMode: 'Meses' | 'Semanas' | 'Dias' = 'Meses',
  filters?: any
): ProjectedCashFlowData {
  const financeiro = snapshot?.financeiro?.datasets || {};
  
  // Entradas = contasReceberParcelas + contasReceberOperacional
  const entradasRaw = [
    ...(financeiro.contasReceberParcelas?.items || []),
    ...(financeiro.contasReceberOperacional?.items || [])
  ];

  // Saídas = contasPagarParcelas + notasFiscaisCompra
  const saidasRaw = [
    ...(financeiro.contasPagarParcelas?.items || []),
    ...(financeiro.notasFiscaisCompra?.items || [])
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

  // Remove duplicatas se houver baseado em ID (documentId ou id)
  const entradasMap = new Map();
  entradasRaw.forEach(e => {
    if (!itemMatchesFilters(e, filters)) return;
    const id = e.id || e.documentId || e.movementId;
    if (id && !entradasMap.has(id)) {
      entradasMap.set(id, e);
    } else if (!id) {
      // Se não tem ID, deixa passar
      entradasMap.set(Math.random(), e);
    }
  });
  const entradas = Array.from(entradasMap.values());

  // Remove duplicates for Saídas
  const saidasMap = new Map();
  saidasRaw.forEach(e => {
    if (!itemMatchesFilters(e, filters)) return;
    const id = e.id || e.documentId || e.movementId || e.billId || e.sequentialNumber;
    if (id && !saidasMap.has(id)) {
      saidasMap.set(id, e);
    } else if (!id) {
      saidasMap.set(Math.random(), e);
    }
  });
  const saidas = Array.from(saidasMap.values());

  // Função para extrair o período
  const getPeriodKey = (dateStr: string) => {
    if (!dateStr) return 'Sem Data';
    let d = parseISO(dateStr);
    // Tenta formato dd/MM/yyyy se ISO falhar
    if (!isValid(d) && dateStr.includes('/')) {
      const parts = dateStr.split(' ')[0].split('/');
      if (parts.length === 3) {
        d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T00:00:00`);
      }
    }
    if (!isValid(d)) return 'Sem Data';

    if (viewMode === 'Meses') {
      return format(d, 'MMM/yyyy', { locale: ptBR }).toUpperCase();
    } else if (viewMode === 'Semanas') {
      return `Sem ${format(d, 'I - yyyy', { locale: ptBR })}`;
    } else {
      return format(d, 'dd/MM', { locale: ptBR });
    }
  };

  const isDateWithinRange = (dateStr: string) => {
    if (!startDateStr || !endDateStr || !dateStr) return true;
    let d = parseISO(dateStr);
    if (!isValid(d) && dateStr.includes('/')) {
      const parts = dateStr.split(' ')[0].split('/');
      if (parts.length === 3) {
        d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T00:00:00`);
      }
    }
    if (!isValid(d)) return true;
    
    const start = parseISO(startDateStr);
    const end = parseISO(endDateStr);
    
    if (isValid(start) && isValid(end)) {
      const dtTime = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const stTime = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
      const edTime = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
      return dtTime >= stTime && dtTime <= edTime;
    }
    return true;
  };

  const periodSet = new Set<string>();
  const categoriesEntrada = new Map<string, Record<string, number>>();
  const categoriesSaida = new Map<string, Record<string, number>>();

  // Process Entradas
  entradas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || item.value || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataRecebimento || item.dueDate || item.date || item.issueDate;
    if (!isDateWithinRange(dateStr)) return;

    const period = getPeriodKey(dateStr);
    periodSet.add(period);

    const category = item.categoria || item.category || item.tipoMovimento || 'Outras Entradas';
    
    if (!categoriesEntrada.has(category)) {
      categoriesEntrada.set(category, {});
    }
    const catData = categoriesEntrada.get(category)!;
    catData[period] = (catData[period] || 0) + amount;
  });

  // Process Saídas
  saidas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || item.value || item.itemsTotalAmount || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataPagamento || item.dueDate || item.date || item.issueDate || item.movementDate;
    if (!isDateWithinRange(dateStr)) return;

    const period = getPeriodKey(dateStr);
    periodSet.add(period);

    const category = item.categoria || item.category || item.centroCusto || 'Outras Saídas';
    
    if (!categoriesSaida.has(category)) {
      categoriesSaida.set(category, {});
    }
    const catData = categoriesSaida.get(category)!;
    catData[period] = (catData[period] || 0) + amount;
  });

  // Se for visualização por Meses, insere todos os 12 meses do ano base
  if (viewMode === 'Meses') {
    const baseYear = startDateStr ? parseISO(startDateStr).getFullYear() : new Date().getFullYear();
    for (let m = 0; m < 12; m++) {
      const d = new Date(baseYear, m, 1);
      periodSet.add(format(d, 'MMM/yyyy', { locale: ptBR }).toUpperCase());
    }
  } else if (viewMode === 'Dias') {
    // Insere todos os dias do mês base
    const baseDate = startDateStr ? parseISO(startDateStr) : new Date();
    const baseYear = baseDate.getFullYear();
    const baseMonth = baseDate.getMonth();
    const daysInMonth = new Date(baseYear, baseMonth + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(baseYear, baseMonth, d);
      periodSet.add(format(date, 'dd/MM', { locale: ptBR }));
    }
  }

  // Order periods simply alphabetically for now or parsing as dates if possible
  const periods = Array.from(periodSet).sort((a, b) => {
    if (a === 'Sem Data') return 1;
    if (b === 'Sem Data') return -1;
    
    if (viewMode === 'Meses') {
      const parseMonthYear = (str: string) => {
        const parts = str.split('/');
        if (parts.length !== 2) return 0;
        const monthStr = parts[0].toLowerCase();
        const year = parseInt(parts[1], 10);
        const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
        const monthIdx = months.indexOf(monthStr);
        return new Date(year, monthIdx, 1).getTime();
      };
      return parseMonthYear(a) - parseMonthYear(b);
    } else if (viewMode === 'Dias') {
      const parseDayMonth = (str: string) => {
        const parts = str.split('/');
        if (parts.length !== 2) return 0;
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        return new Date(2024, month, day).getTime(); // 2024 is leap year, safe for 29/02
      };
      return parseDayMonth(a) - parseDayMonth(b);
    }
    
    return a.localeCompare(b);
  });

  const rows: CashFlowRow[] = [];
  const totalEntradas: Record<string, number> = {};
  const totalSaidas: Record<string, number> = {};
  const resultado: Record<string, number> = {};
  const saldoAcumulado: Record<string, number> = {};

  // Build ENTRADAS rows
  rows.push({ label: 'ENTRADAS OPERACIONAIS', category: '', type: 'ENTRADA', values: {}, total: 0, isHeader: true });
  categoriesEntrada.forEach((values, catName) => {
    let rowTotal = 0;
    periods.forEach(p => {
      const val = values[p] || 0;
      rowTotal += val;
      totalEntradas[p] = (totalEntradas[p] || 0) + val;
    });
    rows.push({ label: catName, category: catName, type: 'ENTRADA', values, total: rowTotal });
  });

  // Build SAÍDAS rows
  rows.push({ label: 'SAÍDAS OPERACIONAIS', category: '', type: 'SAÍDA', values: {}, total: 0, isHeader: true });
  categoriesSaida.forEach((values, catName) => {
    let rowTotal = 0;
    periods.forEach(p => {
      const val = values[p] || 0;
      rowTotal += val;
      totalSaidas[p] = (totalSaidas[p] || 0) + val;
    });
    rows.push({ label: catName, category: catName, type: 'SAÍDA', values, total: rowTotal });
  });

  let acumulado = 0;
  periods.forEach(p => {
    const e = totalEntradas[p] || 0;
    const s = totalSaidas[p] || 0;
    const res = e - s;
    resultado[p] = res;
    acumulado += res;
    saldoAcumulado[p] = acumulado;
  });

  // Saldo Inicial mock
  const saldoInicial = snapshot?.financeiro?.datasets?.balances?.items?.reduce((acc: number, b: any) => acc + (b.balance || 0), 0) || 0;
  if (saldoInicial !== 0) {
     // Reajusta saldo acumulado considerando o inicial
     let ac = saldoInicial;
     periods.forEach(p => {
       ac += resultado[p] || 0;
       saldoAcumulado[p] = ac;
     });
  }

  return {
    periods,
    rows,
    totalEntradas,
    totalSaidas,
    resultado,
    saldoAcumulado
  };
}
