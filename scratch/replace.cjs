const fs = require('fs');
let content = fs.readFileSync('src/bancoData.ts', 'utf8');

const regexToReplace = /(ENTRADA\\s\*CAIXA\|ENTRADA\\s\*DINHEIRO)\)\/\.test\(nonFiscalTag\)/;
const replacement = 'ENTRADA\\s*CAIXA|ENTRADA\\s*DINHEIRO|FOLHA\\s*DE\\s*PAGAMENTO|ORIGEM|INSS|INSTITUTO\\s*NACIONAL|INSTITUTO\\s*FEDERAL|SECRETARIA\\s*DE\\s*FAZENDA)/.test(nonFiscalTag)';

if (regexToReplace.test(content)) {
    content = content.replace(regexToReplace, replacement);
    fs.writeFileSync('src/bancoData.ts', content);
    console.log("Replaced successfully!");
} else {
    console.log("Could not find the target string.");
}
