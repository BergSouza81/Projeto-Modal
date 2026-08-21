const fs = require('fs');

let content = fs.readFileSync('src/App.tsx', 'utf8');

content = content.replace(
  "import GeneralDashboard from './components/GeneralDashboard';",
  "import GeneralDashboard from './modules/visao_geral/components/GeneralDashboard';"
);

content = content.replace(
  "import FinancialDashboard from './components/FinancialDashboard';",
  "import FinancialDashboard from './modules/financeiro/components/FinancialDashboard';"
);

content = content.replace(
  "import ContractsDashboard from './components/ContractsDashboard';",
  "import ContractsDashboard from './modules/contratos/components/ContractsDashboard';"
);

content = content.replace(
  "import Project5DPanel from './components/Project5DPanel';",
  "import Project5DPanel from './modules/projeto_5d/components/Project5DPanel';"
);

content = content.replace(
  "import WeeklyReportModal from './components/WeeklyReportModal';",
  "import WeeklyReportModal from './modules/relatorio/components/WeeklyReportModal';"
);

fs.writeFileSync('src/App.tsx', content);
console.log('App.tsx patched.');
