const fs = require('fs');
let c = fs.readFileSync('src/bancoData.ts', 'utf-8');
c = c.replace("export * from './modules/financeiro/services/financeiroService';", 
  "import { FinanceDateRange, buildFinanceiroMensal, buildFluxoCaixaDetalhado, buildIndicadoresFinanceiros, buildUltimasMovimentacoes, buildFinanceResults, FinanceiroMensalRow } from './modules/financeiro/services/financeiroService';\n" +
  "export { FinanceDateRange, buildFinanceiroMensal, buildFluxoCaixaDetalhado, buildIndicadoresFinanceiros, buildUltimasMovimentacoes, buildFinanceResults, FinanceiroMensalRow };"
);
c = c.replace(/type FinanceTransaction =/g, 'export type FinanceTransaction =');
c = c.replace(/type FinanceIndicator =/g, 'export type FinanceIndicator =');
fs.writeFileSync('src/bancoData.ts', c);
