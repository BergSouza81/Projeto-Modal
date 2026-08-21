const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', 'utf8');

// Helper strings for dynamic dates
const importFormat = `import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';`;

if (!code.includes('import { format')) {
  // It probably has format from date-fns already, let's just make sure.
}

// 1. Replace hardcoded 01/05/2024 até 31/05/2024 with dynamic date strings
// There are multiple instances
code = code.replace(/01\/05\/2024 até 31\/05\/2024/g, `{dateRange.startDate ? format(parseISO(dateRange.startDate), 'dd/MM/yyyy') : ''} até {dateRange.endDate ? format(parseISO(dateRange.endDate), 'dd/MM/yyyy') : ''}`);

// 2. Replace hardcoded "2024 ▼" with dynamic year
code = code.replace(/2024 ▼/g, `{dateRange.startDate ? parseISO(dateRange.startDate).getFullYear() : '2024'} ▼`);

// 3. Replace Weekly Table totals
code = code.replace(
  /580\.000,00<\/td>\s*<td className="py-3 text-right">430\.000,00<\/td>\s*<td className="py-3 text-right text-emerald-400">150\.000,00<\/td>\s*<td className="py-3 text-right">2\.690\.000,00/,
  `{weeklyTable.reduce((acc, curr) => acc + curr.entradas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.reduce((acc, curr) => acc + curr.saidas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className={\`py-3 text-right \${weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}\`}>{weeklyTable.reduce((acc, curr) => acc + curr.resultado, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{weeklyTable.length > 0 ? weeklyTable[weeklyTable.length - 1].saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '0,00'}`
);

// 4. Replace Monthly Table totals
code = code.replace(
  /3\.140\.000,00<\/td>\s*<td className="py-3 text-right">2\.510\.000,00<\/td>\s*<td className="py-3 text-right text-emerald-400">630\.000,00<\/td>\s*<td className="py-3 text-right">2\.840\.000,00/,
  `{monthlyTable.reduce((acc, curr) => acc + curr.entradas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{monthlyTable.reduce((acc, curr) => acc + curr.saidas, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className={\`py-3 text-right \${monthlyTable.reduce((acc, curr) => acc + curr.resultado, 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}\`}>{monthlyTable.reduce((acc, curr) => acc + curr.resultado, 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                      <td className="py-3 text-right">{monthlyTable.length > 0 ? monthlyTable[monthlyTable.length - 1].saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2}) : '0,00'}`
);

fs.writeFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', code);
console.log('Patched CashFlowDashboard.tsx tables');
