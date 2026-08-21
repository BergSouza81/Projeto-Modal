const fs = require('fs');
const lines = fs.readFileSync('src/bancoData.ts', 'utf8').split('\n');
const replacement = `  const issueDateStr = String(entry.issueDate || entry.dataEmissao || entry.date || entry.createdAt || '');
  const isJulyOrLater = issueDateStr >= '2026-07';

  if (isJulyOrLater) {
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE|FIDC|FUNDO\\s*DE\\s*INVESTIMENTO|ENTRADA\\s*DE\\s*CREDITO|ENTRADA\\s*DE\\s*CR[EÉ]DITO|ENTRADA\\s*DE\\s*CAIX|ENTRADA\\s*CAIXA|ENTRADA\\s*DINHEIRO|FOLHA\\s*DE\\s*PAGAMENTO|ORIGEM|INSS|INSTITUTO\\s*NACIONAL|INSTITUTO\\s*FEDERAL|SECRETARIA\\s*DE\\s*FAZENDA)/.test(nonFiscalTag)) {
      return false;
    }
  } else {
    // Keep the old rule exactly as it was for previous months
    if (/(RECARGA|REEMBOLSO|TARIFA|JUROS|MULTA|ESTORNO|SALDO\\s*INICIAL|TRANSFER|TRANSF|REPASSE|AJUSTE|RESGATE)/.test(nonFiscalTag)) {
      return false;
    }
  }`;
lines.splice(788, 3, replacement);
fs.writeFileSync('src/bancoData.ts', lines.join('\n'));
console.log('done');
