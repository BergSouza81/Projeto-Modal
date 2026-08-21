const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', 'utf8');

const tableBlock = `  // Process Tables
  const dailyTable: any[] = [];
  const weeklyTable: any[] = [];
  const monthlyTable: any[] = [];
  
  if (startDateStr && endDateStr) {
    let curr = parseISO(startDateStr);
    const end = parseISO(endDateStr);
    let currentBalance = saldoInicial;
    
    // Monthly aggregation map
    const monthsMap = new Map();
    // Weekly aggregation map 
    const weeksMap = new Map();

    // Map all movements by day
    const dayMap = new Map();
    receivables.forEach((r: any) => {
      const amount = r.balance || r.amount || r.valor || r.value || 0;
      if (amount === 0) return;
      const dueDateStr = r.dueDate || r.date || r.issueDate;
      if (dueDateStr) {
        const d = dueDateStr.split('T')[0];
        const ex = dayMap.get(d) || { entradas: 0, saidas: 0 };
        ex.entradas += amount;
        dayMap.set(d, ex);
      }
    });

    payables.forEach((p: any) => {
      const amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
      if (amount === 0) return;
      const dueDateStr = p.dueDate || p.date || p.issueDate || p.movementDate;
      if (dueDateStr) {
        const d = dueDateStr.split('T')[0];
        const ex = dayMap.get(d) || { entradas: 0, saidas: 0 };
        ex.saidas += amount;
        dayMap.set(d, ex);
      }
    });
    
    // Generate daily sequence up to 10 days for performance in UI
    const daysToGen = Math.min(differenceInDays(end, curr) + 1, 31);
    for (let i = 0; i < daysToGen; i++) {
       const d = addDays(curr, i);
       const dateStr = format(d, 'yyyy-MM-dd');
       const dayData = dayMap.get(dateStr) || { entradas: 0, saidas: 0 };
       
       currentBalance = currentBalance + dayData.entradas - dayData.saidas;
       
       dailyTable.push({ 
         data: format(d, 'dd/MM (E)', { locale: ptBR }), 
         entradas: dayData.entradas, 
         saidas: dayData.saidas, 
         saldoDia: dayData.entradas - dayData.saidas, 
         saldoAcumulado: currentBalance 
       });

       // Aggregate Weekly
       const weekStr = \`Semana \${Math.ceil(d.getDate() / 7)} - \${format(d, 'MMM', { locale: ptBR })}\`;
       const wk = weeksMap.get(weekStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
       wk.entradas += dayData.entradas;
       wk.saidas += dayData.saidas;
       wk.resultado = wk.entradas - wk.saidas;
       wk.saldo = currentBalance;
       weeksMap.set(weekStr, wk);

       // Aggregate Monthly
       const monthStr = format(d, 'MMM/yyyy', { locale: ptBR });
       const mo = monthsMap.get(monthStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
       mo.entradas += dayData.entradas;
       mo.saidas += dayData.saidas;
       mo.resultado = mo.entradas - mo.saidas;
       mo.saldo = currentBalance;
       monthsMap.set(monthStr, mo);
    }

    weeksMap.forEach((val, key) => weeklyTable.push({ semana: key, ...val }));
    monthsMap.forEach((val, key) => monthlyTable.push({ mes: key, ...val }));
  }`;

// Find the old dummy table block and replace it
code = code.replace(/  const dailyTable: any\[\] = \[\];[\s\S]*?monthlyTable\.push\({ mes: 'Mês Atual'.*?}\);\n  }/, tableBlock);

fs.writeFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', code);
console.log('Patched tables in fluxoCaixaService.ts');
