const fs = require('fs');

function parsePtBrFloat(str) {
  if (!str) return 0;
  return parseFloat(str.replace(/\./g, '').replace(',', '.'));
}

const rawLines = fs.readFileSync('scratch/nfse_raw.txt', 'utf8').split('\n').map(l => l.trim()).filter(l => l);

const newItems = [];

for (const line of rawLines) {
  const tokens = line.split(/\s+/);
  if (tokens.length < 5) continue;

  const doc = tokens[0];
  const title = tokens[1];
  const dateStr = tokens[2]; // DD/MM/YYYY
  const grossStr = tokens[3];
  const netStr = tokens[tokens.length - 1];

  const [day, month, year] = dateStr.split('/');
  const issueDate = `${year}-${month}-${day}`;

  const gross = parsePtBrFloat(grossStr);
  const net = parsePtBrFloat(netStr);

  const item = {
    id: `${doc}:${dateStr}:${gross}`,
    companyId: 1,
    companyName: "DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA",
    companyTradeName: "DINAMICA EMPREENDIMENTOS",
    buildingId: 262,
    costCenterId: 262,
    costCenterLabel: "GERAL",
    date: issueDate,
    issueDate: issueDate,
    documentNumber: doc,
    title: parseInt(title) || title,
    description: "SERVICOS - CONFORME NOTA FISCAL",
    type: "Income",
    value: gross,
    netValue: net,
    ir: 0,
    pis: 0,
    inss: 0,
    csll: 0,
    iss: 0,
    cofins: 0,
    csrf: 0,
    selectionType: "I",
    originsIds: "CR",
    sourceEndpoint: "faturamento-validado-pdf",
    netAmount: net,
    officialLiquidSource: "faturamento-oficial"
  };

  newItems.push(item);
}

const financeiroPath = 'public/banco/Financeiro/financeiro.json';
const data = JSON.parse(fs.readFileSync(financeiroPath, 'utf8'));

// We remove all old items from 2026 that had sourceEndpoint == 'faturamento-validado-pdf' 
// OR that were generated inside 2026 for contasReceberOperacional, to avoid duplicates.
const oldItems = data.datasets.contasReceberOperacional.items;
const filteredItems = oldItems.filter(item => {
  if (item.issueDate && item.issueDate.startsWith('2026-')) {
     if (item.sourceEndpoint === 'faturamento-validado-pdf' || (typeof item.documentNumber === 'string' && item.documentNumber.includes('NFSE'))) {
         return false; // Remove them
     }
  }
  return true;
});

// Add our newly parsed items
data.datasets.contasReceberOperacional.items = [...filteredItems, ...newItems];

fs.writeFileSync(financeiroPath, JSON.stringify(data, null, 2));

console.log(`Injected ${newItems.length} valid NFSE records into financeiro.json.`);
