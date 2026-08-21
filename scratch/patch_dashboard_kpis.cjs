const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', 'utf8');

const mappingBlock = `  const financeiro = snapshot?.financeiro?.datasets || {};
  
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

  // Remove duplicatas
  const recMap = new Map();
  receivablesRaw.forEach(r => {
    const id = r.id || r.documentId || r.movementId;
    if (id) recMap.set(id, r);
    else recMap.set(Math.random(), r);
  });
  const receivables = Array.from(recMap.values());

  const payMap = new Map();
  payablesRaw.forEach(p => {
    const id = p.id || p.documentId || p.movementId || p.billId || p.sequentialNumber;
    if (id) payMap.set(id, p);
    else payMap.set(Math.random(), p);
  });
  const payables = Array.from(payMap.values());

  const movements = snapshot?.movements?.items || [];
  const balances = snapshot?.financeiro?.datasets?.saldosContas?.items || snapshot?.balances?.items || [];`;

code = code.replace(`  // Real data parsing from Sienge payload
  const receivables = snapshot?.receivables?.items || [];
  const payables = snapshot?.payables?.items || [];
  const movements = snapshot?.movements?.items || [];
  const balances = snapshot?.balances?.items || [];`, mappingBlock);

// For Receivables processing
const recProcess = `  receivables.forEach((r: any) => {
    const amount = r.balance || r.amount || r.valor || r.value || 0;
    if (amount === 0) return;
    entradasPrev += amount;
    
    const dueDateStr = r.dueDate || r.date || r.issueDate;
    if (dueDateStr) {
      const due = parseISO(dueDateStr);`;
code = code.replace(`  receivables.forEach((r: any) => {
    const amount = r.balance || r.amount || 0;
    entradasPrev += amount;
    
    if (r.dueDate) {
      const due = parseISO(r.dueDate);`, recProcess);

// For Payables processing
const payProcess = `  payables.forEach((p: any) => {
    const amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
    if (amount === 0) return;
    saidasPrev += amount;
    
    const dueDateStr = p.dueDate || p.date || p.issueDate || p.movementDate;
    if (dueDateStr) {
      const due = parseISO(dueDateStr);`;
code = code.replace(`  payables.forEach((p: any) => {
    const amount = p.balance || p.amount || 0;
    saidasPrev += amount;
    
    if (p.dueDate) {
      const due = parseISO(p.dueDate);`, payProcess);

fs.writeFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', code);
console.log('Patched fluxoCaixaService.ts for main Dashboard fields');
