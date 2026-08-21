const fs = require('fs');
const op = JSON.parse(fs.readFileSync('public/banco/Financeiro/financeiro.json', 'utf8')).datasets.contasReceberOperacional.items;
const feb = op.filter(o => o.issueDate && o.issueDate.startsWith('2026-02'));
console.log(feb.map(j => `NF: ${j.documentNumber} | Titulo: ${j.title} | Desc: ${j.description}`).join('\n'));
