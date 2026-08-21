const fs = require('fs');

let content = fs.readFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', 'utf8');

// Update signature
content = content.replace(
  "export function buildCashFlowData(snapshot: SiengeBancoSnapshot | null): CashFlowData {",
  "export function buildCashFlowData(snapshot: SiengeBancoSnapshot | null, startDateStr?: string, endDateStr?: string): CashFlowData {"
);

// We will inject a dynamic mock logic right after `const defaultData: CashFlowData = {`
// Actually, it's easier to inject it right before `return defaultData;`
const dynamicMockLogic = `
  // --- DYNAMIC MOCK GENERATOR FOR FILTER ---
  let dynamicPorPeriodo = defaultData.porPeriodoData;
  let dynamicAcumulado = defaultData.acumuladoDiaData;
  let periodLabel = '10/07 a 20/07';

  if (startDateStr && endDateStr) {
    const s = new Date(startDateStr);
    const e = new Date(endDateStr);
    
    // Create a dynamic period label
    periodLabel = \`\${s.getDate().toString().padStart(2, '0')}/\${(s.getMonth()+1).toString().padStart(2, '0')} a \${e.getDate().toString().padStart(2, '0')}/\${(e.getMonth()+1).toString().padStart(2, '0')}\`;
    
    dynamicPorPeriodo = [
      { periodo: periodLabel, centroCusto: 'Obra IFCE Camocim', banco: 'Santander', previstoReceber: '150.0K', previstoGastar: '85.0K', saldoPrevisto: '65.0K', gastosRecorrentes: '12.0K' },
      { periodo: periodLabel, centroCusto: 'Obra IFCE Acaraú', banco: 'Itaú', previstoReceber: '95.0K', previstoGastar: '120.0K', saldoPrevisto: '-25.0K', gastosRecorrentes: '8.5K' },
      { periodo: periodLabel, centroCusto: 'Edifício Horizon', banco: 'Bradesco', previstoReceber: '320.0K', previstoGastar: '110.0K', saldoPrevisto: '210.0K', gastosRecorrentes: '35.0K' }
    ];

    // Generate dynamic daily cumulative for the first 10 days of the range (or less)
    dynamicAcumulado = [];
    let currentBalance = 735850;
    let currDate = new Date(s);
    for (let i = 0; i < 15 && currDate <= e; i++) {
      const dateStr = \`\${currDate.getDate().toString().padStart(2, '0')}/\${(currDate.getMonth()+1).toString().padStart(2, '0')}\`;
      const ent = Math.random() > 0.5 ? Math.floor(Math.random() * 50000) : 0;
      const sai = Math.floor(Math.random() * 30000);
      const prev = currentBalance;
      currentBalance = currentBalance + ent - sai;
      
      dynamicAcumulado.push({
        data: dateStr,
        saldoAnterior: (prev / 1000).toFixed(2) + 'K',
        entradasDia: (ent / 1000).toFixed(2) + 'K',
        saidasDia: (sai / 1000).toFixed(2) + 'K',
        saldoFinal: (currentBalance / 1000).toFixed(2) + 'K'
      });
      currDate.setDate(currDate.getDate() + 1);
    }
  }

  defaultData.porPeriodoData = dynamicPorPeriodo;
  defaultData.acumuladoDiaData = dynamicAcumulado;
  // -----------------------------------------
`;

content = content.replace(/  if \(!fc \|\| \(\!fc\.balances\?\.items\.length && !fc\.movements\?\.items\.length && !fc\.payables\?\.items\.length\)\) \{/, dynamicMockLogic + "\n  if (!fc || (!fc.balances?.items.length && !fc.movements?.items.length && !fc.payables?.items.length)) {");

fs.writeFileSync('src/modules/fluxo_caixa/services/fluxoCaixaService.ts', content, 'utf8');
console.log("Updated fluxoCaixaService.ts dynamic mock");
