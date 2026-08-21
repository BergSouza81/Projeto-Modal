const fs = require('fs');

function patch(filePath, replaceMap) {
  let content = fs.readFileSync(filePath, 'utf8');
  for (const [from, to] of Object.entries(replaceMap)) {
    content = content.replace(new RegExp(from, 'g'), to);
  }
  fs.writeFileSync(filePath, content);
}

patch('src/modules/contratos/components/ContractsDashboard.tsx', {
  "from '\\.\\./modules/contratos/kpis/contractsModel'": "from '../kpis/contractsModel'",
  "from '\\.\\./\\.\\./\\.\\./components/contracts/ContractsSections'": "from '../../../../components/contracts/ContractsSections'",
  "from '\\.\\./components/contracts/ContractsSections'": "from '../../../../components/contracts/ContractsSections'"
});

// For GeneralDashboard
patch('src/modules/visao_geral/components/GeneralDashboard.tsx', {
  "from '\\.\\./\\.\\./\\.\\./modules/": "from '../../"
});

// For Project5DPanel
patch('src/modules/projeto_5d/components/Project5DPanel.tsx', {
  "from '\\.\\./\\.\\./\\.\\./modules/": "from '../../"
});

console.log('Fixed imports via regex!');
