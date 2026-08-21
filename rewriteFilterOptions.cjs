const fs = require('fs');

let content = fs.readFileSync('src/bancoData.ts', 'utf8');

const newFunc = `export function getFilterOptionsFromSnapshot(snapshot: SiengeBancoSnapshot): DashboardFilterOptions {
  const allEnterprises = snapshot.obras.items || [];
  const customers = snapshot.clientes.items || [];
  const companies = snapshot.empresas.items || [];
  const purchases = snapshot.compras.items || [];

  // Only expose obras that have at least one purchase order linked
  // Wait, for this specific filter cascade, maybe we want ALL obras if they are associated with the company,
  // but let's stick to the current logic of filtering by enterpriseIdsWithOrders just in case.
  const enterpriseIdsWithOrders = new Set(
    purchases.flatMap(o => [o.buildingId, o.costCenterId].filter((id): id is number => id != null)),
  );
  const enterprises = allEnterprises.filter(e => enterpriseIdsWithOrders.has(e.id));

  const obras = ['Todas', ...uniqueSorted(enterprises.map(item => item.name))];
  const clientes = ['Todos', ...uniqueSorted([
    ...companies.map(item => item.tradeName || item.name),
    ...customers.map(item => item.name),
  ])];
  const empresas = ['Todas', ...uniqueSorted(companies.map(getCompanyDisplayName))];
  const responsaveis = ['Todos', ...uniqueSorted([
    ...enterprises.map(item => item.modifiedBy || item.createdBy),
    ...purchases.map(item => item.buyerId),
  ])];

  const empresaToObrasMap: Record<string, string[]> = {};
  
  empresas.forEach(empName => {
    if (empName === 'Todas') {
      empresaToObrasMap[empName] = obras;
    } else {
      // Find the company by this name
      const matchedCompany = companies.find(c => getCompanyDisplayName(c) === empName);
      if (matchedCompany) {
        // Find enterprises (obras) belonging to this company
        const relatedObras = enterprises.filter(e => e.companyId === matchedCompany.id).map(e => e.name);
        empresaToObrasMap[empName] = ['Todas', ...uniqueSorted(relatedObras)];
      } else {
        empresaToObrasMap[empName] = ['Todas'];
      }
    }
  });

  return {
    obras: obras.length > 1 ? obras : DEFAULT_FILTER_OPTIONS.obras,
    periodos: LISTA_PERIODOS,
    clientes: clientes.length > 1 ? clientes : DEFAULT_FILTER_OPTIONS.clientes,
    empresas: empresas.length > 1 ? empresas : DEFAULT_FILTER_OPTIONS.empresas,
    responsaveis: responsaveis.length > 1 ? responsaveis : DEFAULT_FILTER_OPTIONS.responsaveis,
    empresaToObrasMap
  };
}`;

content = content.replace(/export function getFilterOptionsFromSnapshot[\s\S]*?empresaToObrasMap\n  };\n}/, newFunc);
// If it didn't match the new one yet (because the previous replace missed or it's the first time), let's just do a robust replace:

content = content.replace(/export function getFilterOptionsFromSnapshot\(snapshot: SiengeBancoSnapshot\): DashboardFilterOptions \{[\s\S]*?responsaveis: responsaveis\.length > 1 \? responsaveis : DEFAULT_FILTER_OPTIONS\.responsaveis,\n  \};\n\}/, newFunc);

fs.writeFileSync('src/bancoData.ts', content, 'utf8');
console.log('Updated getFilterOptionsFromSnapshot');
