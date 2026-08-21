import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SIENGE_SUBDOMAIN = process.env.SIENGE_SUBDOMAIN;
const SIENGE_USER = process.env.SIENGE_API_USER;
const SIENGE_PASS = process.env.SIENGE_API_PASSWORD;

const auth = Buffer.from(`${SIENGE_USER}:${SIENGE_PASS}`).toString('base64');
const BASE_URL = `https://${SIENGE_SUBDOMAIN}.sienge.com.br/api/v1`;

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

async function fetchFromSienge(endpoint, method = 'GET', body = null) {
  const url = `${BASE_URL}${endpoint}`;
  console.log(`Fetching: ${url}`);
  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined,
      agent: httpsAgent
    });

    if (!response.ok) {
      console.error(`Error ${response.status}: ${response.statusText}`);
      const text = await response.text();
      console.error(`Response body: ${text}`);
      return null;
    }

    return await response.json();
  } catch (err) {
    console.error(`Request failed: ${err.message}`);
    return null;
  }
}

async function fetchAllPages(endpoint) {
  let allItems = [];
  let offset = 0;
  const limit = 200;
  let hasMore = true;

  while (hasMore) {
    const separator = endpoint.includes('?') ? '&' : '?';
    const url = `${endpoint}${separator}limit=${limit}&offset=${offset}`;
    const data = await fetchFromSienge(url);
    
    if (!data || !data.results) {
      break;
    }

    allItems = allItems.concat(data.results);
    
    if (data.results.length < limit) {
      hasMore = false;
    } else {
      offset += limit;
    }
  }

  return allItems;
}

async function main() {
  console.log("Iniciando extração do Fluxo de Caixa (Sienge API)...");

  // Define date range
  const firstDay = '2026-01-01';
  const lastDay = '2027-01-01';

  const saldos = await fetchAllPages('/contas-correntes/saldos');
  
  // Sienge titulos-receber e pagar usam startDate e endDate
  const receivables = await fetchAllPages(`/titulos-receber?startDate=${firstDay}&endDate=${lastDay}`);
  const payables = await fetchAllPages(`/titulos-pagar?startDate=${firstDay}&endDate=${lastDay}`);
  const movimentos = await fetchAllPages(`/caixa-bancos/movimentos?startDate=${firstDay}&endDate=${lastDay}`);

  const outputData = {
    metadata: {
      extractedAt: new Date().toISOString(),
      period: { start: firstDay, end: lastDay }
    },
    balances: { items: saldos || [] },
    receivables: { items: receivables || [] },
    payables: { items: payables || [] },
    movements: { items: movimentos || [] }
  };

  const backupDir = path.join(__dirname, '../../public/banco/backup');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const outputPath = path.join(backupDir, 'fluxoCaixaReal.json');
  fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2), 'utf8');
  console.log(`\nExtração concluída com sucesso! Salvo em: ${outputPath}`);
}

main().catch(console.error);
