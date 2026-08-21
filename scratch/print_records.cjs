const fs = require('fs');
const op = JSON.parse(fs.readFileSync('public/banco/Financeiro/financeiro.json', 'utf8')).datasets.contasReceberOperacional.items;
const jan = op.filter(o => o.issueDate && o.issueDate.startsWith('2026-01')).slice(0, 5);
console.log(jan.map(j => `NF: ${j.documentNumber} | Data: ${j.issueDate} | Bruto: ${j.value} | Líq: ${j.netValue}`).join('\n'));
