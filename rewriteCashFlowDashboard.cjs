const fs = require('fs');

let content = fs.readFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', 'utf8');

// Insert CaixaTab import and tabs logic
content = content.replace("import { buildCashFlowData } from '../services/fluxoCaixaService';", "import { buildCashFlowData } from '../services/fluxoCaixaService';\nimport CaixaTab from './CaixaTab';");

const tabsStateStr = `  const [selectedMonth, setSelectedMonth] = useState('Julho 2026');
  const [activeTab, setActiveTab] = useState('Geral');

  const { kpis, chartData, curvaSData, agingData, distribuicaoSaidas, tableData, porPeriodoData, acumuladoDiaData, caixaKpis } = React.useMemo(() => buildCashFlowData(snapshot || null), [snapshot]);

  const dashboardData = { kpis, bankAccounts: [], chartData, curvaSData, agingData, distribuicaoSaidas, tableData, porPeriodoData, acumuladoDiaData, caixaKpis };
`;

content = content.replace(/const \[selectedMonth, setSelectedMonth\] = useState\('Julho 2026'\);\s+const \{ kpis[^\n]+\n/m, tabsStateStr);

const tabsUI = `      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-3xl font-extrabold tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
            DINÂMICA EMPREENDIMENTOS
          </h1>
          <div className="h-6 w-px bg-slate-700"></div>
          <h2 className="text-lg text-slate-400 font-semibold tracking-wider">FLUXO DE CAIXA</h2>
        </div>
        
        <div className="flex bg-[#0f172a] rounded-lg p-1 border border-slate-700/50">
          <button 
            onClick={() => setActiveTab('Geral')}
            className={\`px-6 py-1.5 rounded-md text-sm font-bold transition-all \${activeTab === 'Geral' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-slate-200'}\`}
          >
            GERAL
          </button>
          <button 
            onClick={() => setActiveTab('Caixa')}
            className={\`px-6 py-1.5 rounded-md text-sm font-bold transition-all \${activeTab === 'Caixa' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-slate-200'}\`}
          >
            CAIXA
          </button>
        </div>

        <div className="flex items-center gap-4">`;

content = content.replace(/<div className="flex justify-between items-center mb-6">[\s\S]+?<div className="flex items-center gap-4">/, tabsUI);


// Wrap the whole content in activeTab check
const generalTabStart = `      {activeTab === 'Geral' ? (
        <>
          {/* KPIs (Glassmorphism Cards) */}`;

const generalTabEnd = `        </>
      ) : (
        <CaixaTab data={dashboardData as any} />
      )}
    </div>
  );
}`;

content = content.replace("{/* KPIs (Glassmorphism Cards) */}", generalTabStart);
content = content.replace(/<\/table>\s*<\/GlassCard>\s*<\/div>\s*\);\s*\}/, "</table>\n      </GlassCard>\n" + generalTabEnd);

fs.writeFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', content, 'utf8');
console.log("Updated CashFlowDashboard.tsx");
