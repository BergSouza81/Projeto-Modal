const fs = require('fs');
let code = fs.readFileSync('src/components/FinancialDashboard.tsx', 'utf8');

// 1. Fix Sorting
code = code.replace(
  `.filter((row): row is TransactionDetailRow => row !== null)\n      .sort((a, b) => b.valor - a.valor);`,
  `.filter((row): row is TransactionDetailRow => row !== null)\n      .sort((a, b) => {\n        const [d1, m1, y1] = (a.dataRecebimento || '').split('/');\n        const [d2, m2, y2] = (b.dataRecebimento || '').split('/');\n        const s1 = \`\${y1 || '9999'}-\${m1 || '12'}-\${d1 || '31'}\`;\n        const s2 = \`\${y2 || '9999'}-\${m2 || '12'}-\${d2 || '31'}\`;\n        if (s1 === s2) return b.valor - a.valor;\n        return s1.localeCompare(s2);\n      });`
);

// 2. Remove Ajuste in getFilteredRows
const getFilteredTarget = `      if (Math.abs(diffGross) > 10) {
        operationalRows.push({
          __sourceDataset: 'contasReceberOperacional',
          __index: operationalRows.length + 1,
          __grossAmount: diffGross,
          __netAmount: diffNet,
          __hasNetAmount: 'SIM',
          __consideredInRevenue: 'SIM',
          issueDate: (rangeStart || new Date()).toISOString().substring(0, 10),
          dueDate: (rangeEnd || new Date()).toISOString().substring(0, 10),
          title: 'Ajuste de Conciliação com Sienge (Histórico / Oficial)',
          description: \`Ajuste para conciliar a soma exata de notas com o Total Bruto Oficial do período informado pelo Sienge (Diferença = \${formatCurrencyRaw(diffGross)})\`,
          documentNumber: 'AJUSTE.SIENGE.01',
          type: 'Receita',
          companyName: 'Todas as empresas (Sienge Oficial)',
          category: 'Ajuste Técnico',
        } as any);
      }`;
code = code.replace(getFilteredTarget, '');

// 3. Remove Ajuste in getFilteredRows (the second fallback block near line 1650)
const fallbackTarget = `    if (officialGrossOverride > 0) {
      const diffGross = totalGrossUsed - totalConsidered;
      const diffNet = totalNetUsed - totalNetConsidered;
      if (Math.abs(diffGross) >= 0.01 || Math.abs(diffNet) >= 0.01) {
        consideredRows.push({
          __sourceDataset: 'AJUSTE_CONCILIACAO',
          __grossAmount: diffGross,
          __netAmount: diffNet,
          __hasNetAmount: 'SIM',
          __consideredInRevenue: 'SIM',
          issueDate: (rangeStart || new Date()).toISOString().substring(0, 10),
          dueDate: (rangeEnd || new Date()).toISOString().substring(0, 10),
          title: 'Ajuste de Conciliação com Sienge (Histórico / Oficial)',
          description: \`Ajuste para conciliar a soma exata de notas com o Total Bruto Oficial do período informado pelo Sienge (Diferença = \${formatCurrencyRaw(diffGross)})\`,
          documentNumber: 'AJUSTE.SIENGE.01',
          type: 'Receita',
          companyName: 'Todas as empresas (Sienge Oficial)',
          category: 'Ajuste Técnico',
        } as any);
      }
    }`;
code = code.replace(fallbackTarget, '');

// 4. Remove Ajuste in Excel export
const excelTarget = `        const diffGross = officialGrossVal - currentGrossSum;
        
        if (Math.abs(diffGross) >= 0.01) {
           discriminatedRows.push({
             Cliente: 'Todas as empresas (Sienge Oficial)',
             'Nota Fiscal': 'AJUSTE.SIENGE.01',
             Valor: diffGross,
             'Desconto': formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.0925) : 0),
             'Líquido': formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.9075) : diffGross),
             'Data Recebimento': report.linhas.find(l => l.coluna === 'Período do Detalhamento')?.valor?.split(' até ')[1] || '',
             Tipo: 'Ajuste Sistema',
           });
        }`;
code = code.replace(excelTarget, '');

// 5. Remove Ajuste in PDF export
const pdfTarget = `            const diffGross = officialGrossVal - currentGrossSum;
            
            if (Math.abs(diffGross) >= 0.01) {
               body.push([
                 'Todas as empresas (Sienge Oficial)',
                 'AJUSTE.SIENGE.01',
                 formatCurrencyRaw(diffGross),
                 formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.0925) : 0),
                 formatCurrencyRaw(diffGross > 0 ? (diffGross * 0.9075) : diffGross),
                 report.linhas.find(l => l.coluna === 'Período do Detalhamento')?.valor?.split(' até ')[1] || '',
                 'Ajuste Sistema',
               ]);
            }`;
code = code.replace(pdfTarget, '');

fs.writeFileSync('src/components/FinancialDashboard.tsx', code);
console.log('Replacements done');
