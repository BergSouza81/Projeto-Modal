const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/services/ProjectedCashFlowService.ts', 'utf8');

// 1. Update Entradas mapping to include `item.value`
const entradasMapping = `  // Process Entradas
  entradas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || item.value || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataRecebimento || item.dueDate || item.date || item.issueDate;`;
code = code.replace(`  // Process Entradas
  entradas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataRecebimento || item.dueDate || item.issueDate;`, entradasMapping);

// 2. Add notasFiscaisCompra to Saidas
const saidasRaw = `  // Saídas = contasPagarParcelas + notasFiscaisCompra
  const saidasRaw = [
    ...(financeiro.contasPagarParcelas?.items || []),
    ...(financeiro.notasFiscaisCompra?.items || [])
  ];

  // Remove duplicates for Saídas
  const saidasMap = new Map();
  saidasRaw.forEach(e => {
    const id = e.id || e.documentId || e.movementId || e.billId || e.sequentialNumber;
    if (id && !saidasMap.has(id)) {
      saidasMap.set(id, e);
    } else if (!id) {
      saidasMap.set(Math.random(), e);
    }
  });
  const saidas = Array.from(saidasMap.values());`;
code = code.replace(`  // Saídas = contasPagarParcelas
  const saidas = financeiro.contasPagarParcelas?.items || [];`, saidasRaw);

// 3. Update Saidas mapping to include `item.itemsTotalAmount` and `item.value`
const saidasMapping = `  // Process Saídas
  saidas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || item.value || item.itemsTotalAmount || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataPagamento || item.dueDate || item.date || item.issueDate || item.movementDate;`;
code = code.replace(`  // Process Saídas
  saidas.forEach((item: any) => {
    const amount = item.valor || item.amount || item.balance || 0;
    if (amount === 0) return;
    
    let dateStr = item.dataPagamento || item.dueDate || item.issueDate;`, saidasMapping);

fs.writeFileSync('src/modules/fluxo_caixa/services/ProjectedCashFlowService.ts', code);
console.log('Patched ProjectedCashFlowService.ts');
