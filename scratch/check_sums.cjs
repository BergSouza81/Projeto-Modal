const fs = require('fs');

const data = JSON.parse(fs.readFileSync('public/banco/Financeiro/financeiro.json', 'utf8'));
const op = data.datasets.contasReceberOperacional.items;
const kpi = JSON.parse(fs.readFileSync('public/banco/Relatorio/receita-operacional-oficial-por-mes.json', 'utf8'));

for (let i = 1; i <= 8; i++) {
  const m = '2026-0' + i;
  const items = op.filter(o => o.issueDate && o.issueDate.startsWith(m));
  const total = items.reduce((a, b) => a + (b.value || 0), 0);
  const official = kpi.find(k => k.month === m)?.gross || 0;
  console.log(`${m}: Items=${items.length}, InjectedSum=${total.toFixed(2)}, OfficialSum=${official.toFixed(2)}, Diff=${(total - official).toFixed(2)}`);
}
