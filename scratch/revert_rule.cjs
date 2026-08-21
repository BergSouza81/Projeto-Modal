const fs = require('fs');
const lines = fs.readFileSync('src/bancoData.ts', 'utf8').split('\n');
const startIdx = lines.findIndex(l => l.includes('const issueDateStr = String(entry.issueDate'));
const endIdx = lines.findIndex(l => l.includes('// Keep the old rule exactly as it was for previous months')) + 5;
const replacement = `  if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE)/.test(nonFiscalTag)) {
    return false;
  }`;
lines.splice(startIdx, endIdx - startIdx, replacement);
fs.writeFileSync('src/bancoData.ts', lines.join('\n'));
console.log('done');
