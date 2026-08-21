const fs = require('fs');
let code = fs.readFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', 'utf8');

// 1. Imports
const imports = `import CaixaTab from './CaixaTab';
import { buildProjectedCashFlow } from '../services/ProjectedCashFlowService';
import ProjectedCashFlowModal from './ProjectedCashFlowModal';`;
code = code.replace(`import CaixaTab from './CaixaTab';`, imports);

// 2. State
const stateInsertion = `  const [activePreset, setActivePreset] = useState('Mês Atual');
  const [isProjectedModalOpen, setProjectedModalOpen] = useState(false);`;
code = code.replace(`  const [activePreset, setActivePreset] = useState('Mês Atual');`, stateInsertion);

// 3. Button
const buttonInsertion = `        <div className="flex items-center gap-4">
          <button 
            onClick={() => setProjectedModalOpen(true)}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-4 py-1.5 text-sm font-bold text-slate-300 transition-colors"
          >
            RELATÓRIO DRE/PROJETADO
          </button>
          <button 
            onClick={onRefresh}`;
code = code.replace(`        <div className="flex items-center gap-4">
          <button 
            onClick={onRefresh}`, buttonInsertion);

// 4. Modal Render
const modalRender = `      ) : (
        <CaixaTab data={dashboardData as any} />
      )}

      {isProjectedModalOpen && (
        <ProjectedCashFlowModal
          isOpen={isProjectedModalOpen}
          onClose={() => setProjectedModalOpen(false)}
          data={buildProjectedCashFlow(snapshot || localData, dateRange?.startDate, dateRange?.endDate, isMonthlyView || isMacroView ? 'Meses' : isWeeklyView ? 'Semanas' : 'Dias')}
          companyName={empresaNome}
        />
      )}
    </div>
  );
}`;
code = code.replace(`      ) : (
        <CaixaTab data={dashboardData as any} />
      )}
    </div>
  );
}`, modalRender);

fs.writeFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', code);
console.log('Patched CashFlowDashboard');
