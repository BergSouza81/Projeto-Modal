const officialRevenueByMonth = new Map();
const JSON_STR = '[{"month":"2026-01","gross":2920035.8,"net":null}]';
JSON.parse(JSON_STR).forEach(item => officialRevenueByMonth.set(item.month, item));
const monthlyTotal = Array.from(officialRevenueByMonth.entries()).reduce((acc, [, vals]) => ({ gross: acc.gross + vals.gross, net: acc.net + vals.net }), { gross: 0, net: 0 });
console.log('monthlyTotal:', monthlyTotal);
