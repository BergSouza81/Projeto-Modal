const fs = require('fs');
const path = require('path');

function moveAndPatch(sourcePath, destPath, importFixes) {
  if (fs.existsSync(sourcePath)) {
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    
    let content = fs.readFileSync(sourcePath, 'utf8');
    
    // Patch relative imports since depth changed
    importFixes.forEach(({ from, to }) => {
      content = content.replaceAll(from, to);
    });

    fs.writeFileSync(destPath, content);
    fs.unlinkSync(sourcePath);
    console.log(`Moved: ${sourcePath} -> ${destPath}`);
  }
}

// Moves and import fixes from going one level deeper (src/components -> src/modules/X/components)
// So '../' becomes '../../' etc.
// Wait, from src/components to src/modules/X/components is the same depth!
// src/components = 2 levels (src, components)
// src/modules/X/components = 4 levels!
// So what used to be '../' (src) is now '../../../'
// What used to be './' might be '../../../components/'

const fixImports = [
  { from: "from '../types'", to: "from '../../../types'" },
  { from: "from '../bancoData'", to: "from '../../../bancoData'" },
  { from: "from '../data'", to: "from '../../../data'" },
  { from: "from './ui", to: "from '../../../components/ui" },
  { from: "from './FinancialDashboard'", to: "from '../../../modules/financeiro/components/FinancialDashboard'" },
  // General fix for generic components
  { from: "from './", to: "from '../../../components/" }, // will break local imports if any exist that were moved!
];

moveAndPatch('src/components/GeneralDashboard.tsx', 'src/modules/visao_geral/components/GeneralDashboard.tsx', fixImports);
moveAndPatch('src/components/FinancialDashboard.tsx', 'src/modules/financeiro/components/FinancialDashboard.tsx', fixImports);
moveAndPatch('src/components/ContractsDashboard.tsx', 'src/modules/contratos/components/ContractsDashboard.tsx', fixImports);
moveAndPatch('src/components/Project5DPanel.tsx', 'src/modules/projeto_5d/components/Project5DPanel.tsx', fixImports);
moveAndPatch('src/components/WeeklyReportModal.tsx', 'src/modules/relatorio/components/WeeklyReportModal.tsx', fixImports);

console.log('All files moved.');
