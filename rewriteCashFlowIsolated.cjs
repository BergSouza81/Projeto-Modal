const fs = require('fs');

let content = fs.readFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', 'utf8');

// Ensure useEffect is imported
if (!content.includes('useEffect')) {
  content = content.replace("import React, { useState } from 'react';", "import React, { useState, useEffect } from 'react';");
}

const stateAndFetchLogic = `  const [selectedMonth, setSelectedMonth] = useState('Julho 2026');
  const [activeTab, setActiveTab] = useState('Geral');
  
  // Independent Filter State for Cash Flow
  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-07-31');
  const [localData, setLocalData] = useState<any>(null);

  // Load from isolated backup database
  useEffect(() => {
    fetch('/banco/backup/fluxoCaixaReal.json')
      .then(res => res.json())
      .then(data => setLocalData(data))
      .catch(err => console.error("Error loading isolated cash flow data:", err));
  }, []);

  // Use localData instead of snapshot if available, otherwise use snapshot (or null for default mock)
  const { kpis, chartData, curvaSData, agingData, distribuicaoSaidas, tableData, porPeriodoData, acumuladoDiaData, caixaKpis } = React.useMemo(() => buildCashFlowData(localData || snapshot || null), [localData, snapshot]);
`;

content = content.replace(/const \[selectedMonth, setSelectedMonth\] = useState\('Julho 2026'\);\s+const \[activeTab, setActiveTab\] = useState\('Geral'\);\s+const \{ kpis[^\n]+\n/m, stateAndFetchLogic);

const filterUI = `        <div className="flex items-center gap-4">
          
          <div className="flex items-center gap-2 bg-[#0f172a] border border-slate-700/50 rounded-lg p-1.5 shadow-inner">
            <Calendar className="w-4 h-4 text-slate-400 ml-2" />
            <input 
              type="date" 
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent text-sm text-slate-300 font-medium focus:outline-none placeholder-slate-500 w-[110px]"
            />
            <span className="text-slate-500 font-bold px-1">Até</span>
            <input 
              type="date" 
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent text-sm text-slate-300 font-medium focus:outline-none placeholder-slate-500 w-[110px]"
            />
          </div>

          <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white rounded-lg font-bold text-sm shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-all">
            <RefreshCw className={\`w-4 h-4 \${isRefreshing ? 'animate-spin' : ''}\`} />
            ATUALIZAR
          </button>
        </div>
      </div>`;

content = content.replace(/<div className="flex items-center gap-4">\s*<div className="bg-\[#0f172a\] border border-slate-700\/50 rounded-lg px-4 py-2 flex items-center gap-3">[\s\S]+?<\/button>\s*<\/div>\s*<\/div>/, filterUI);

fs.writeFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', content, 'utf8');
console.log("Updated CashFlowDashboard.tsx for isolated fetch");
