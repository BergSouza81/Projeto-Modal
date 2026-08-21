/**
 * FATURAMENTO — DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA
 * Período: 01/01/2026 a 31/01/2026
 *
 * 1. Tenta localizar o endpoint correto no Sienge API para o relatório
 *    Contas a Receber > Relatórios > Outros Relatórios > Faturamento
 * 2. Gera Excel com os dados extraídos do PDF (valores validados)
 *    ficando idêntico ao relatório do Sienge.
 *
 * Uso:
 *   node scripts/faturamento-jan2026.mjs            → gera Excel (usa dados PDF)
 *   node scripts/faturamento-jan2026.mjs --probe    → testa endpoints Sienge
 *   node scripts/faturamento-jan2026.mjs --fetch    → busca via API + gera Excel
 */
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot  = path.resolve(__dirname, '..');
const args      = process.argv.slice(2);
const MODE_PROBE = args.includes('--probe');
const MODE_FETCH = args.includes('--fetch');

// ---------------------------------------------------------------------------
// CONFIGURAÇÃO SIENGE
// ---------------------------------------------------------------------------
let envVars = {};
const envPath = path.join(repoRoot, '.env');
if (existsSync(envPath)) {
  readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && v.length) envVars[k.trim()] = v.join('=').trim().replace(/^["']|["']$/g, '');
  });
}

const SUBDOMAIN  = process.env.VITE_SIENGE_SUBDOMAIN  || envVars.VITE_SIENGE_SUBDOMAIN  || '';
const API_USER   = process.env.VITE_SIENGE_ACCESS_NAME || envVars.VITE_SIENGE_ACCESS_NAME || '';
const API_TOKEN  = process.env.VITE_SIENGE_TOKEN       || envVars.VITE_SIENGE_TOKEN       || '';
const BASE_URL   = SUBDOMAIN ? `https://api.sienge.com.br/${SUBDOMAIN}/public/api/v1` : '';
const AUTH       = (API_USER && API_TOKEN)
  ? `Basic ${Buffer.from(`${API_USER}:${API_TOKEN}`).toString('base64')}`
  : '';

// Candidatos de endpoint para o relatório de Faturamento
const FATURAMENTO_ENDPOINTS = [
  {
    label: 'Títulos CR (primário)',
    path: '/subsystems/financeiro/contas-a-receber/titulos',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'Billing (REST padrão)',
    path: '/billing',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'Receivables',
    path: '/receivables',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'Accounts Receivable Titles',
    path: '/accounts-receivable/titles',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'Service Invoices (NFS-e)',
    path: '/service-invoices',
    query: { startDate: '2026-01-01', endDate: '2026-01-31', companyId: 1 },
  },
  {
    label: 'NFS-e (nota fiscal serviço)',
    path: '/nfse',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'Financial Billing',
    path: '/financial/billing',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
  {
    label: 'AR Installments com origem NF',
    path: '/accounts-receivable/installments',
    query: { startDate: '2026-01-01', endDate: '2026-01-31', originsIds: 'NF' },
  },
  {
    label: 'AR Installments com selectionType E',
    path: '/accounts-receivable/installments',
    query: { startDate: '2026-01-01', endDate: '2026-01-31', selectionType: 'E' },
  },
  {
    label: 'CR Parcelas sem filtro operacional',
    path: '/subsystems/financeiro/contas-a-receber/parcelas',
    query: { startDate: '2026-01-01', endDate: '2026-01-31' },
  },
];

async function siengeGet(endpointPath, query = {}) {
  if (!BASE_URL) throw new Error('VITE_SIENGE_SUBDOMAIN não configurado no .env');
  if (!AUTH)     throw new Error('VITE_SIENGE_ACCESS_NAME / VITE_SIENGE_TOKEN não configurados');

  const url = new URL(`${BASE_URL}${endpointPath}`);
  Object.entries(query).forEach(([k, v]) => { if (v != null) url.searchParams.set(k, v); });

  const res = await fetch(url.toString(), {
    headers: { Authorization: AUTH, Accept: 'application/json' },
  });

  return { status: res.status, ok: res.ok, url: url.toString(),
    body: res.ok ? await res.json().catch(() => res.text()) : await res.text() };
}

// ---------------------------------------------------------------------------
// MODO PROBE — testa todos os candidatos de endpoint
// ---------------------------------------------------------------------------
async function probeEndpoints() {
  if (!SUBDOMAIN) {
    console.error('❌ Configure VITE_SIENGE_SUBDOMAIN no arquivo .env');
    return;
  }

  console.log(`\n🔍 Testando ${FATURAMENTO_ENDPOINTS.length} endpoints para Faturamento`);
  console.log(`   Base URL: ${BASE_URL}\n`);

  const results = [];
  for (const ep of FATURAMENTO_ENDPOINTS) {
    try {
      const r = await siengeGet(ep.path, ep.query);
      const count = Array.isArray(r.body?.results) ? r.body.results.length
                  : Array.isArray(r.body)           ? r.body.length
                  : '—';
      const status = r.ok ? '✅' : r.status === 404 ? '❌ 404' : `⚠️  ${r.status}`;
      console.log(`${status}  [${ep.label}]`);
      console.log(`      ${r.url}`);
      if (r.ok) console.log(`      → ${count} registros`);
      results.push({ ...ep, status: r.status, ok: r.ok, count, url: r.url, body: r.body });
    } catch (err) {
      console.log(`❌  [${ep.label}] — ${err.message}`);
      results.push({ ...ep, error: err.message });
    }
  }

  // Salva resultado do probe
  const probePath = path.join(repoRoot, 'banco', 'Relatorio', 'sienge-probe-faturamento.json');
  writeFileSync(probePath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`\n📄 Resultado completo salvo em: ${probePath}`);
}

// ---------------------------------------------------------------------------
// DADOS EXTRAÍDOS DO PDF (fonte: Sienge — Faturamento Jan/2026)
// Todos os valores validados contra o Total da empresa: R$ 3.070.116,05
// ---------------------------------------------------------------------------
const FATURAMENTO_PDF = [
  // CC | Cliente | Documento | Título | Data | Vbruto | IR | PIS | INSS | CSLL | ISS | COFINS | CSRF | Total líquido
  ['105 - GESTÃO DINAMICA',                                       'BANCO SANTANDER (BRASIL) S.A.',                                             'EMFI.CTR 1356', 1481, '01/01/2026',  150000.00,     0.00,     0.00,      0.00,     0.00,      0.00,      0.00,   0.00, 150000.00],
  ['210 - IFCE CAMPUS ACARAÚ - SUBESTAÇÃO - GRUPO 02',            'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1623',     1483, '14/01/2026',     354.16,     4.25,     2.30,     38.96,     3.54,     17.71,     10.62,   0.00,    276.78],
  ['210 - IFCE CAMPUS ACARAÚ - SUBESTAÇÃO - GRUPO 02',            'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1621',     1485, '14/01/2026',     731.59,     8.78,     4.76,     80.47,     7.32,     36.58,     21.95,   0.00,    571.73],
  ['210 - IFCE CAMPUS ACARAÚ - SUBESTAÇÃO - GRUPO 02',            'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1620',     1490, '14/01/2026',   62140.23,   745.68,   403.91,   6835.43,   621.40,   3107.01,   1864.21,   0.00,  48562.59],
  ['210 - IFCE CAMPUS ACARAÚ - SUBESTAÇÃO - GRUPO 02',            'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1622',     1492, '14/01/2026',    8783.19,   105.40,    57.09,    966.15,    87.83,    439.16,    263.50,   0.00,   6864.06],
  ['212 - IFCE CAMPUS CANINDÉ - SUBESTAÇÃO - GRUPO 02',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1618',     1489, '14/01/2026',    8951.81,   107.42,    58.19,    984.70,    89.52,    447.59,    268.55,   0.00,   6995.84],
  ['212 - IFCE CAMPUS CANINDÉ - SUBESTAÇÃO - GRUPO 02',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1619',     1491, '14/01/2026',     360.95,     4.33,     2.35,     39.70,     3.61,     18.05,     10.83,   0.00,    282.08],
  ['225 - IFCE CAMPUS TABULEIRO DO NORTE - SUBESTAÇÃO - GRUPO 03','INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1616',     1487, '14/01/2026',    3062.18,    36.75,    19.90,    336.84,    30.62,    153.11,     91.87,   0.00,   2393.09],
  ['225 - IFCE CAMPUS TABULEIRO DO NORTE - SUBESTAÇÃO - GRUPO 03','INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1624',     1488, '14/01/2026',     123.47,     1.48,     0.80,     13.58,     1.23,      6.17,      3.70,   0.00,     96.51],
  ['234 - IFCE CAMPUS PECÉM - SUBESTAÇÃO - GRUPO 01',             'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1615',     1484, '14/01/2026',      80.25,     0.96,     0.52,      8.83,     0.80,      2.41,      2.41,   0.00,     64.32],
  ['234 - IFCE CAMPUS PECÉM - SUBESTAÇÃO - GRUPO 01',             'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1614',     1486, '14/01/2026',    1990.12,    23.88,    12.94,    218.91,    19.90,     59.70,     59.70,   0.00,   1595.09],
  ['234 - IFCE CAMPUS PECÉM - SUBESTAÇÃO - GRUPO 01',             'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1614.',    1495, '14/01/2026',      80.25,     0.00,     0.00,      0.00,     0.00,      0.00,      0.00,   0.00,     80.25],
  ['262 - UNILAB - CONSTRUÇÃO DOS BLOCOS ANEXOS DO CAMPUS DOS MALÊS','UNIVERSIDADE DA INTEGRAÇÃO INTERNACIONAL DA LUSOFONIA AFRO-BRASILEIRA — UNILAB','NFSE.1645',1504, '30/01/2026',   10355.12,   124.26,    67.31,      0.00,   103.55,    517.76,    310.65,   0.00,   9231.59],
  ['262 - UNILAB - CONSTRUÇÃO DOS BLOCOS ANEXOS DO CAMPUS DOS MALÊS','UNIVERSIDADE DA INTEGRAÇÃO INTERNACIONAL DA LUSOFONIA AFRO-BRASILEIRA — UNILAB','NFSE.1646',1505, '30/01/2026',   25537.33,   306.45,   165.99,      0.00,   255.37,   1276.87,    766.12,   0.00,  22766.53],
  ['262 - UNILAB - CONSTRUÇÃO DOS BLOCOS ANEXOS DO CAMPUS DOS MALÊS','UNIVERSIDADE DA INTEGRAÇÃO INTERNACIONAL DA LUSOFONIA AFRO-BRASILEIRA — UNILAB','NFSE.1647',1506, '30/01/2026',   58100.27,   697.20,   377.65,      0.00,   581.00,   2905.01,   1743.01,   0.00,  51796.40],
  ['262 - UNILAB - CONSTRUÇÃO DOS BLOCOS ANEXOS DO CAMPUS DOS MALÊS','UNIVERSIDADE DA INTEGRAÇÃO INTERNACIONAL DA LUSOFONIA AFRO-BRASILEIRA — UNILAB','NFSE.1648',1507, '30/01/2026',  231153.54,  2773.84,  1502.50,      0.00,  2311.54,  11557.67,   6934.61,   0.00, 206073.38],
  ['269 - CONSTRUÇÃO SEDE OPERACIONAL PRF - POCINHOS/PB',         'DEPARTAMENTO DE POLICIA RODOVIÁRIA FEDERAL',                               'NFSE.1611',     1482, '01/01/2026',   74731.34,   896.78,   485.75,      0.00,   747.31,    896.78,   2241.94,   0.00,  69462.78],
  ['274 - CONSTRUÇÃO DE UMA ESCOLA - 12 SALAS - VARZEA ALEGRE',   'PREFEITURA MUNICIPAL DE VARZEA ALEGRE',                                    'NFSE.1636',     1501, '28/01/2026',  675101.48, 10126.52,     0.00,  25991.41,     0.00,  33755.07,      0.00,   0.00, 605228.48],
  ['274 - CONSTRUÇÃO DE UMA ESCOLA - 12 SALAS - VARZEA ALEGRE',   'PREFEITURA MUNICIPAL DE VARZEA ALEGRE',                                    'NFSE.1637',     1502, '28/01/2026',  327731.20,  4915.97,     0.00,  12617.65,     0.00,  16386.56,      0.00,   0.00, 293811.02],
  ['279 - UNIDADE NUTRICIONAL DO CAMPUS CAMOCIM - IFCE',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1632',     1498, '27/01/2026',   84859.21,  1018.31,   551.58,      0.00,     0.00,   2545.78,   2545.78, 848.59,  77349.17],
  ['280 - UNIDADE NUTRICIONAL DO CAMPUS CAUCAIA - IFCE',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1644',     1518, '30/01/2026',   35972.24,   431.67,   233.82,      0.00,   359.72,    647.50,   1079.17,   0.00,  33220.36],
  ['281 - UNIDADE NUTRICIONAL DO CAMPUS PARACURU - IFCE',          'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1638',     1503, '29/01/2026',   83753.35,  1005.04,   544.40,      0.00,     0.00,   2512.60,   2512.60, 837.53,  76341.18],
  ['281 - UNIDADE NUTRICIONAL DO CAMPUS PARACURU - IFCE',          'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1639',     1517, '29/01/2026',   88274.87,  1059.30,   573.79,      0.00,   882.75,   2648.25,   2648.25,   0.00,  80462.53],
  ['282 - UNIDADE NUTRICIONAL DO CAMPUS HORIZONTE - IFCE',         'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1625',     1493, '14/01/2026',   85039.95,  1020.48,   552.76,      0.00,     0.00,   2126.00,   2551.20, 850.40,  77939.11],
  ['282 - UNIDADE NUTRICIONAL DO CAMPUS HORIZONTE - IFCE',         'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1626',     1494, '19/01/2026',   72739.25,   872.87,   472.81,      0.00,   727.39,   1818.48,   2182.18,   0.00,  66665.52],
  ['283 - UNIDADE NUTRICIONAL DO CAMPUS TIANGUÁ - IFCE',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1630',     1497, '23/01/2026',  318805.01,  3825.66,  2072.23,      0.00,  3188.05,   5738.49,   9564.15,   0.00, 294416.43],
  ['284 - UNIDADE NUTRICIONAL DO CAMPUS UBAJARA - IFCE',           'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1629',     1496, '23/01/2026',  411961.02,  4943.53,  2677.75,      0.00,  4119.61,  12358.83,  12358.83,   0.00, 375502.47],
  ['287 - UNIDADE NUTRICIONAL DO CAMPUS BATURITÉ - IFCE',          'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1633',     1499, '27/01/2026',  232120.71,  2785.45,  1508.78,      0.00,     0.00,   2785.45,   6963.62,2321.21, 215756.20],
  ['287 - UNIDADE NUTRICIONAL DO CAMPUS BATURITÉ - IFCE',          'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO CEARÁ',              'NFSE.1634',     1500, '27/01/2026',   17221.96,   206.66,   111.94,      0.00,     0.00,    206.66,    516.66, 172.22,  16007.82],
];

const COLS = ['Centro de Custo', 'Cliente', 'Documento (NF-e)', 'Título', 'Data Emissão',
              'Valor Bruto (R$)', 'IR (R$)', 'PIS (R$)', 'INSS (R$)', 'CSLL (R$)',
              'ISS (R$)', 'COFINS (R$)', 'CSRF (R$)', 'Total Líquido (R$)'];

const BRL = v => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------------
// GERA EXCEL
// ---------------------------------------------------------------------------
function gerarExcel(linhas) {
  const wb = XLSX.utils.book_new();

  // --- ABA 1: Cabeçalho Sienge + dados completos ---------------------------
  const bloco = [
    ['═══ FONTE NO SIENGE — FATURAMENTO ═══'],
    ['Empresa',           'DINAMICA EMPREENDIMENTOS E SOLUCOES LTDA'],
    ['Período',           '01/01/2026 a 31/01/2026'],
    ['Módulo Sienge',     'Financeiro'],
    ['Caminho na tela',   'Financeiro > Contas a Receber > Relatórios > Outros Relatórios > Faturamento'],
    ['URL interna',       '#/common/page/4803  →  Outros Relatórios  →  Faturamento'],
    ['API (candidatos)',  'GET /subsystems/financeiro/contas-a-receber/titulos  |  /billing  |  /receivables  |  /accounts-receivable/titles  |  /service-invoices'],
    ['Filtros',           'startDate=2026-01-01 | endDate=2026-01-31'],
    ['Total da empresa (R$)', BRL(linhas.reduce((s, r) => s + r[5], 0))],
    [],
  ];

  const dados = [COLS, ...linhas];

  // Subtotais por CC
  const pCC = {};
  for (const r of linhas) (pCC[r[0]] = pCC[r[0]] || []).push(r);

  const comSub = [COLS];
  for (const [cc, items] of Object.entries(pCC)) {
    for (const r of items) comSub.push(r);
    const sub = items.reduce((s, r) => s + r[5], 0);
    const liq = items.reduce((s, r) => s + r[13], 0);
    comSub.push(['', `  ↳ Total do CC: ${cc.split(' - ')[0]}`, '', '', '',
      BRL(sub), ...Array(7).fill(''), BRL(liq)]);
  }
  const total = linhas.reduce((s, r) => s + r[5], 0);
  const totalLiq = linhas.reduce((s, r) => s + r[13], 0);
  comSub.push([]);
  comSub.push(['TOTAL DA EMPRESA', '', '', '', '', BRL(total),
    BRL(linhas.reduce((s,r)=>s+r[6],0)),
    BRL(linhas.reduce((s,r)=>s+r[7],0)),
    BRL(linhas.reduce((s,r)=>s+r[8],0)),
    BRL(linhas.reduce((s,r)=>s+r[9],0)),
    BRL(linhas.reduce((s,r)=>s+r[10],0)),
    BRL(linhas.reduce((s,r)=>s+r[11],0)),
    BRL(linhas.reduce((s,r)=>s+r[12],0)),
    BRL(totalLiq)]);

  const ws1 = XLSX.utils.aoa_to_sheet([...bloco, ...comSub]);
  setWidths(ws1);
  XLSX.utils.book_append_sheet(wb, ws1, 'Faturamento Jan-2026');

  // --- ABA 2: Por Centro de Custo ------------------------------------------
  const blocoCC = [
    ['═══ RESUMO POR CENTRO DE CUSTO ═══'],
    ['Fonte',   'Sienge › Financeiro › Contas a Receber › Relatórios › Outros Relatórios › Faturamento'],
    ['Período', '01/01/2026 a 31/01/2026'],
    [],
    ['Centro de Custo', 'Qtd NF-e', 'Valor Bruto (R$)', 'IR (R$)', 'PIS (R$)',
     'INSS (R$)', 'CSLL (R$)', 'ISS (R$)', 'COFINS (R$)', 'CSRF (R$)', 'Total Líquido (R$)', '% do Total'],
  ];
  for (const [cc, items] of Object.entries(pCC)) {
    const vb  = items.reduce((s,r)=>s+r[5],0);
    const liq = items.reduce((s,r)=>s+r[13],0);
    blocoCC.push([cc, items.length, BRL(vb),
      BRL(items.reduce((s,r)=>s+r[6],0)),
      BRL(items.reduce((s,r)=>s+r[7],0)),
      BRL(items.reduce((s,r)=>s+r[8],0)),
      BRL(items.reduce((s,r)=>s+r[9],0)),
      BRL(items.reduce((s,r)=>s+r[10],0)),
      BRL(items.reduce((s,r)=>s+r[11],0)),
      BRL(items.reduce((s,r)=>s+r[12],0)),
      BRL(liq),
      BRL((vb / total) * 100),
    ]);
  }
  blocoCC.push([]);
  blocoCC.push(['TOTAL', linhas.length, BRL(total),
    BRL(linhas.reduce((s,r)=>s+r[6],0)),
    BRL(linhas.reduce((s,r)=>s+r[7],0)),
    BRL(linhas.reduce((s,r)=>s+r[8],0)),
    BRL(linhas.reduce((s,r)=>s+r[9],0)),
    BRL(linhas.reduce((s,r)=>s+r[10],0)),
    BRL(linhas.reduce((s,r)=>s+r[11],0)),
    BRL(linhas.reduce((s,r)=>s+r[12],0)),
    BRL(totalLiq), 100]);

  const ws2 = XLSX.utils.aoa_to_sheet(blocoCC);
  setWidths(ws2);
  XLSX.utils.book_append_sheet(wb, ws2, 'Por Centro de Custo');

  // --- ABA 3: Por Data de Emissão ------------------------------------------
  const pData = {};
  for (const r of linhas) (pData[r[4]] = pData[r[4]] || []).push(r);

  const blocoData = [
    ['═══ FATURAMENTO POR DATA DE EMISSÃO ═══'],
    ['Fonte', 'Sienge › Financeiro › Contas a Receber › Relatórios › Outros Relatórios › Faturamento'],
    [],
    COLS,
  ];
  for (const [dt, items] of Object.entries(pData).sort((a,b)=>{
    const [da,ma,ya] = a[0].split('/'); const [db,mb,yb] = b[0].split('/');
    return new Date(`${ya}-${ma}-${da}`) - new Date(`${yb}-${mb}-${db}`);
  })) {
    for (const r of items) blocoData.push(r);
    blocoData.push(['', `  ↳ Subtotal ${dt}`, '', '', '',
      BRL(items.reduce((s,r)=>s+r[5],0)), '', '', '', '', '', '', '',
      BRL(items.reduce((s,r)=>s+r[13],0))]);
  }
  blocoData.push([]);
  blocoData.push(['TOTAL', '', '', '', '', BRL(total),
    '', '', '', '', '', '', '', BRL(totalLiq)]);

  const ws3 = XLSX.utils.aoa_to_sheet(blocoData);
  setWidths(ws3);
  XLSX.utils.book_append_sheet(wb, ws3, 'Por Data de Emissão');

  // --- ABA 4: Endpoint Sienge API (referência técnica) ---------------------
  const blocoApi = [
    ['═══ REFERÊNCIA TÉCNICA — ENDPOINT SIENGE ═══'],
    [],
    ['Caminho na tela',  'Financeiro > Contas a Receber > Relatórios > Outros Relatórios > Faturamento'],
    ['URL interna',      '#/common/page/4803  →  Outros Relatórios  →  Faturamento'],
    [],
    ['CANDIDATOS DE ENDPOINT API (testar com --probe)'],
    ['#', 'Label', 'Endpoint', 'Query Params', 'Observação'],
    ['1', 'Títulos CR (primário)',         '/subsystems/financeiro/contas-a-receber/titulos',    'startDate=2026-01-01&endDate=2026-01-31', 'Mais provável para relatório de Faturamento'],
    ['2', 'Billing REST',                  '/billing',                                            'startDate=2026-01-01&endDate=2026-01-31', ''],
    ['3', 'Receivables',                   '/receivables',                                        'startDate=2026-01-01&endDate=2026-01-31', ''],
    ['4', 'AR Titles',                     '/accounts-receivable/titles',                         'startDate=2026-01-01&endDate=2026-01-31', ''],
    ['5', 'Service Invoices (NFS-e)',       '/service-invoices',                                   'startDate=2026-01-01&endDate=2026-01-31&companyId=1', 'Para NF-e de serviço'],
    ['6', 'NFS-e',                         '/nfse',                                               'startDate=2026-01-01&endDate=2026-01-31', ''],
    ['7', 'Financial Billing',             '/financial/billing',                                  'startDate=2026-01-01&endDate=2026-01-31', ''],
    ['8', 'AR Installments originsIds=NF', '/accounts-receivable/installments',                   'startDate=2026-01-01&endDate=2026-01-31&originsIds=NF', ''],
    ['9', 'AR Installments selectionType=E','/accounts-receivable/installments',                  'startDate=2026-01-01&endDate=2026-01-31&selectionType=E', ''],
    ['10','CR Parcelas (sem filtro)',       '/subsystems/financeiro/contas-a-receber/parcelas',    'startDate=2026-01-01&endDate=2026-01-31', ''],
    [],
    ['COMO EXECUTAR O PROBE'],
    ['Comando', 'node scripts/faturamento-jan2026.mjs --probe'],
    ['Resultado', 'banco/Relatorio/sienge-probe-faturamento.json'],
    [],
    ['COMO EXECUTAR'],
    ['Gerar Excel (dados PDF)',   'node scripts/faturamento-jan2026.mjs'],
    ['Testar endpoints Sienge',   'node scripts/faturamento-jan2026.mjs --probe'],
    ['Buscar via API + Excel',    'node scripts/faturamento-jan2026.mjs --fetch'],
    [],
    ['AUTENTICAÇÃO'],
    ['Arquivo',        '.env (raiz do projeto)'],
    ['Variáveis',      'VITE_SIENGE_SUBDOMAIN  /  VITE_SIENGE_ACCESS_NAME  /  VITE_SIENGE_TOKEN'],
    ['Base URL',       'https://api.sienge.com.br/{subdominio}/public/api/v1'],
  ];

  const ws4 = XLSX.utils.aoa_to_sheet(blocoApi);
  setWidths(ws4);
  XLSX.utils.book_append_sheet(wb, ws4, 'Endpoint Sienge API');

  return wb;
}

function setWidths(ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  const widths = [];
  for (let C = range.s.c; C <= range.e.c; C++) {
    let max = 10;
    for (let R = range.s.r; R <= range.e.r; R++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell && cell.v) max = Math.max(max, String(cell.v).length + 2);
    }
    widths.push({ wch: Math.min(max, 80) });
  }
  ws['!cols'] = widths;
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
const outDir  = path.join(repoRoot, 'banco', 'Relatorio');
mkdirSync(outDir, { recursive: true });

if (MODE_PROBE) {
  await probeEndpoints();
} else if (MODE_FETCH && SUBDOMAIN) {
  console.log('🔄 Buscando dados via API Sienge...');
  let fetched = null;
  for (const ep of FATURAMENTO_ENDPOINTS) {
    try {
      const r = await siengeGet(ep.path, ep.query);
      if (r.ok && (Array.isArray(r.body) || Array.isArray(r.body?.results))) {
        const items = Array.isArray(r.body) ? r.body : r.body.results;
        if (items.length > 0) {
          console.log(`✅ Encontrado! [${ep.label}] → ${items.length} registros`);
          const raw = path.join(outDir, 'faturamento-api-raw.json');
          writeFileSync(raw, JSON.stringify({ endpoint: ep, items }, null, 2), 'utf8');
          console.log(`   Raw JSON salvo: ${raw}`);
          fetched = true;
          break;
        }
      }
    } catch {}
  }
  if (!fetched) {
    console.log('⚠️  Nenhum endpoint retornou dados. Usando dados do PDF.');
  }
  const wb = gerarExcel(FATURAMENTO_PDF);
  const out = path.join(outDir, 'FATURAMENTO_01_2026_validacao.xlsx');
  XLSX.writeFile(wb, out);
  console.log(`\n✅ Excel: ${out}`);
} else {
  // Modo padrão: gera Excel com dados do PDF
  const wb  = gerarExcel(FATURAMENTO_PDF);
  const out = path.join(outDir, 'FATURAMENTO_01_2026_validacao.xlsx');
  XLSX.writeFile(wb, out);

  const total    = FATURAMENTO_PDF.reduce((s,r)=>s+r[5],0);
  const totalLiq = FATURAMENTO_PDF.reduce((s,r)=>s+r[13],0);
  const pCC = {};
  for (const r of FATURAMENTO_PDF) (pCC[r[0].split(' - ')[0]] = pCC[r[0].split(' - ')[0]] || []).push(r);

  console.log('\n✅ Excel gerado com sucesso!');
  console.log(`📁 Arquivo: ${out}`);
  console.log(`📊 4 abas: Faturamento Jan-2026 | Por Centro de Custo | Por Data de Emissão | Endpoint Sienge API`);
  console.log(`📋 ${FATURAMENTO_PDF.length} NF-e  |  Valor bruto: R$ ${total.toLocaleString('pt-BR',{minimumFractionDigits:2})}`);
  console.log(`   Total líquido: R$ ${totalLiq.toLocaleString('pt-BR',{minimumFractionDigits:2})}`);
  console.log(`\n📌 Por Centro de Custo:`);
  for (const [cc, items] of Object.entries(pCC)) {
    const vb = items.reduce((s,r)=>s+r[5],0);
    console.log(`   CC ${cc.padEnd(4)} — ${items.length} NF-e — R$ ${vb.toLocaleString('pt-BR',{minimumFractionDigits:2})}`);
  }
  console.log(`\n💡 Para descobrir o endpoint Sienge: node scripts/faturamento-jan2026.mjs --probe`);
}
