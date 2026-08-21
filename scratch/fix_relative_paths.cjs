const fs = require('fs');

function patch(filePath, replaceMap) {
  let content = fs.readFileSync(filePath, 'utf8');
  for (const [from, to] of Object.entries(replaceMap)) {
    content = content.replaceAll(from, to);
  }
  fs.writeFileSync(filePath, content);
}

patch('src/modules/contratos/components/ContractsDashboard.tsx', {
  "from '../../../modules/contratos/kpis/contractsModel'": "from '../kpis/contractsModel'",
  "from '../../../modules/contratos/services/contractsService'": "from '../services/contractsService'"
});

// Since my move_components.cjs did `{ from: "from '../", to: "from '../../../" }`
// The original `from '../modules/contratos/...'` became `from '../../../modules/contratos/...'`.

patch('src/modules/visao_geral/components/GeneralDashboard.tsx', {
  "from '../../../modules/financeiro/components/charts/FinanceCharts'": "from '../../financeiro/components/charts/FinanceCharts'",
  "from '../../../modules/financeiro/components/ProjectedCashFlowModal'": "from '../../financeiro/components/ProjectedCashFlowModal'",
  "from '../../../modules/fluxo_caixa/components/CashFlowDashboard'": "from '../../fluxo_caixa/components/CashFlowDashboard'",
  "from '../../../modules/suprimentos/components/SuprimentosDashboard'": "from '../../suprimentos/components/SuprimentosDashboard'",
  "from '../../../modules/financeiro/services/auditDetails'": "from '../../financeiro/services/auditDetails'",
});

// Project5DPanel:
patch('src/modules/projeto_5d/components/Project5DPanel.tsx', {
  // if it had ../modules
  "from '../../../modules/": "from '../../"
});

console.log('Fixed relative paths in moved files!');
