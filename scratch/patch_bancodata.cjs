const fs = require('fs');

let code = fs.readFileSync('src/bancoData.ts', 'utf8');

// 1. Insert contasReceberParcelas fetch block after contasPagarParcelas
const addContasReceber = `  let contasReceberParcelas;
  try {
    const payload = await fetchPagedFromSienge<any>('/subsystems/financeiro/contas-a-receber/parcelas', {
      startDate,
      endDate,
      withBankMovements: true,
    });
    contasReceberParcelas = {
      ...payload,
      endpointUsed: '/subsystems/financeiro/contas-a-receber/parcelas',
    };
  } catch (error) {
    errors.push({ resource: 'contasReceberParcelas', message: error instanceof Error ? error.message : 'Falha ao carregar parcelas de contas a receber.' });
  }

  const mergedObras`;

code = code.replace('  const mergedObras', addContasReceber);

// 2. Add to datasets object
const addDataset = `        notasFiscaisCompra,
        contasPagarParcelas,
        contasReceberParcelas,`;

code = code.replace(`        notasFiscaisCompra,
        contasPagarParcelas,`, addDataset);

fs.writeFileSync('src/bancoData.ts', code);
console.log('Patched bancoData.ts');
