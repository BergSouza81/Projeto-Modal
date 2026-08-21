const fs = require('fs');
let c = fs.readFileSync('src/modules/financeiro/services/financeiroService.ts', 'utf-8');
const expectedTop = `import { FinanceTransaction, FinanceIndicator } from '../../../types';
import { SiengeBancoSnapshot, AccountStatement, AccountsPayableInstallment, parseIsoDate, dateInRange, getAccountStatementDate, isAccountStatementOutflow, getAccountStatementAmount, isOpenOrPartialStatus, getInstallmentDueDate, getInstallmentRemainingAmount, getCustoRealEntryDate, isValidatedStockConsumptionEntry, getCustoRealEntryScopeId, formatDateBR } from '../../../bancoData';

export type FinanceiroMensalRow = {
  mes: string;
`;
// Fix the multi_replace mess up
c = c.replace('  anoMes: string;', expectedTop + '  anoMes: string;');
fs.writeFileSync('src/modules/financeiro/services/financeiroService.ts', c);
