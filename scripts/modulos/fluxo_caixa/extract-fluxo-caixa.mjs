import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

async function loadEnvFile(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex <= 0) continue;
      const key = trimmed.slice(0, separatorIndex).trim();
      let value = trimmed.slice(separatorIndex + 1).trim();
      if (!key || process.env[key]) continue;
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

await loadEnvFile(path.join(process.cwd(), '.env'));

const SIENGE_API_TOKEN = process.env.SIENGE_API_TOKEN || process.env.SIENGE_PLATFORM_TOKEN;

if (!SIENGE_API_TOKEN) {
  console.warn('WARN: SIENGE_API_TOKEN is not defined in .env! Fluxo de Caixa extractions will mock data or fail.');
}

const BASE_URL = 'https://api.sienge.com.br';
const AUTH_HEADER = `Bearer ${SIENGE_API_TOKEN}`;

async function fetchFromSienge(endpoint, method = 'GET', body = null) {
  if (!SIENGE_API_TOKEN) {
    // If no token, return empty array to prevent breaking the build during development
    return { results: [], items: [] };
  }

  const url = `${BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      Authorization: AUTH_HEADER,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      const text = await response.text();
      console.error(`Sienge request failed (${response.status}) for ${url}: ${text}`);
      return { items: [], results: [] };
    }
    return await response.json();
  } catch (error) {
    console.error(`Fetch error for ${url}:`, error.message);
    return { items: [], results: [] };
  }
}

async function runExtraction() {
  const cwd = process.cwd();
  const backupDir = path.join(cwd, 'public', 'banco', 'backup', 'FluxoCaixa');
  await fs.mkdir(backupDir, { recursive: true });

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  
  // 6 months back, 6 months forward
  const startDate = new Date(today.getFullYear(), today.getMonth() - 6, 1).toISOString().split('T')[0];
  const endDate = new Date(today.getFullYear(), today.getMonth() + 6, 28).toISOString().split('T')[0];

  console.log(`[FluxoCaixa] Starting extraction from ${startDate} to ${endDate}...`);

  // 1. Balances
  console.log('[FluxoCaixa] Fetching balances...');
  const balances = await fetchFromSienge(`/accounts/v1/balances?date=${todayStr}`);
  await fs.writeFile(path.join(backupDir, 'balances.json'), JSON.stringify(balances, null, 2));

  // 2. Cash and Bank Movements (Realizado)
  console.log('[FluxoCaixa] Fetching cash movements...');
  const movements = await fetchFromSienge(`/bulk-data/v1/cash-and-bank-movements?startDate=${startDate}&endDate=${todayStr}`);
  await fs.writeFile(path.join(backupDir, 'movements.json'), JSON.stringify(movements, null, 2));

  // 3. Accounts Payable (Saídas Previstas / A Pagar)
  console.log('[FluxoCaixa] Fetching accounts payable...');
  const payables = await fetchFromSienge('/accounts-payable/v1/titles/search', 'POST', {
    dueDateStart: todayStr,
    dueDateEnd: endDate,
    situation: "OPEN"
  });
  await fs.writeFile(path.join(backupDir, 'payables.json'), JSON.stringify(payables, null, 2));

  // 4. Accounts Receivable (Entradas Previstas / A Receber)
  console.log('[FluxoCaixa] Fetching accounts receivable...');
  const receivables = await fetchFromSienge('/accounts-receivable/v1/titles/search', 'POST', {
    dueDateStart: todayStr,
    dueDateEnd: endDate,
    situation: "OPEN"
  });
  await fs.writeFile(path.join(backupDir, 'receivables.json'), JSON.stringify(receivables, null, 2));

  console.log('[FluxoCaixa] Extractions completed successfully! Data saved to public/banco/backup/FluxoCaixa/');
}

runExtraction().catch(console.error);
