const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', 'utf8');

const logicBlock = `  const today = new Date();
  
  let saldoInicial = 0;
  // Fallback: sum current balances if available
  balances.forEach((b: any) => saldoInicial += (b.balance || 0));

  let currFilterStart: Date | null = null;
  let currFilterEnd: Date | null = null;
  if (startDateStr && endDateStr) {
    currFilterStart = parseISO(startDateStr);
    currFilterEnd = parseISO(endDateStr);
  }

  // Attempt to deduce a more accurate saldoInicial from extratoContas if available
  // extratoContas often contains 'balance' and 'date'. We could find the balance right before our filter start.
  const extrato = snapshot?.financeiro?.datasets?.extratoContas?.items || [];
  if (extrato.length > 0 && currFilterStart) {
    // Sort ascending by date
    const sortedExtrato = [...extrato].sort((a, b) => new Date(a.date || a.movementDate).getTime() - new Date(b.date || b.movementDate).getTime());
    const beforeStart = sortedExtrato.filter(e => isBefore(parseISO(e.date || e.movementDate), currFilterStart!));
    if (beforeStart.length > 0) {
      saldoInicial = beforeStart[beforeStart.length - 1].balance || saldoInicial;
    }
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
  });`;

// Find where to replace
code = code.replace(/  const today = new Date\(\);[\s\S]*?else agingPagar\.d90plus \+= amount;\n    }\n  }\);/g, logicBlock);

fs.writeFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', code);
console.log('Patched fluxoCaixaService filter logic!');
