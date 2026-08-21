const fs = require('fs');

let code = fs.readFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', 'utf8');

// Remove localData hook
code = code.replace(/  const \[localData, setLocalData\] = useState<any>\(null\);\n/g, '');

const fetchBlock = `  // Load from isolated backup database
  useEffect(() => {
    fetch('/banco/backup/fluxoCaixaReal.json')
      .then(res => res.json())
      .then(data => setLocalData(data))
      .catch(err => console.error("Error loading isolated cash flow data:", err));
  }, []);`;
code = code.replace(fetchBlock, '');

// Replace useMemo
const memoBlock = `  // Use localData instead of snapshot if available, otherwise use snapshot (or null for default mock)
  // Also pass filters so the service can generate reactive mock numbers
  const dashboardData = React.useMemo(() => buildCashFlowData(localData || snapshot || null, dateRange.startDate, dateRange.endDate, filters), [localData, snapshot, dateRange.startDate, dateRange.endDate, filters]);`;

const newMemoBlock = `  // Build Cash Flow Dashboard Data directly from the Sienge snapshot
  const dashboardData = React.useMemo(() => buildCashFlowData(snapshot || null, dateRange.startDate, dateRange.endDate, filters), [snapshot, dateRange.startDate, dateRange.endDate, filters]);`;

code = code.replace(memoBlock, newMemoBlock);

fs.writeFileSync('src/modules/fluxo_caixa/components/CashFlowDashboard.tsx', code);
console.log('Removed localData completely.');
