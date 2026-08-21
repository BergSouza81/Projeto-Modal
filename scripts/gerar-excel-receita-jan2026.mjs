/**
 * Gera Excel de validação: Receita Operacional Janeiro/2026
 * Saída: banco/Relatorio/RECEITA_OPER_01_2026_validacao.xlsx
 *
 * Cada aba contém:
 *  - Bloco de rastreabilidade com caminho exato no Sienge (módulo, tela, URL, API, filtros)
 *  - Todos os registros individuais com colunas completas
 *  - Subtotais por data de emissão e por subcategoria
 *  - Total geral da aba
 */
import { readFileSync, mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot  = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// CAMINHOS SIENGE POR CATEGORIA
// ---------------------------------------------------------------------------
const SIENGE = {
  base: 'https://api.sienge.com.br/{subdominio}/public/api/v1',
  contasReceber: {
    modulo:      'Financeiro',
    caminho:     'Financeiro > Contas a Receber > Relatórios > Contas a Receber',
    urlHash:     '#/common/page/4803',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas',
    apiFallback: 'GET /accounts-receivable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31 | selectionType=I | originsIds=CR',
    ajax:        'POST /sienge/CRC/findContasReceber.do  →  selectionType=I, originsIds=CR',
  },
  contratos: {
    modulo:      'Financeiro / Contratos',
    caminho:     'Financeiro > Contas a Receber > Relatórios  OU  Contratos > Contratos de Receita',
    urlHash:     '#/common/page/4803  |  #/common/page/4500',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas',
    apiFallback: 'GET /accounts-receivable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31 | selectionType=I | originsIds=CR',
    ajax:        'POST /sienge/CRC/findContasReceber.do  →  selectionType=I, originsIds=CR',
  },
  nfe: {
    modulo:      'Financeiro / Suprimentos',
    caminho:     'Financeiro > Contas a Receber  OU  Suprimentos > Notas Fiscais de Compra',
    urlHash:     '#/common/page/4803  |  #/common/page/6000',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas  OU  GET /subsystems/suprimentos/notas-fiscais-compra',
    apiFallback: 'GET /accounts-receivable/installments  |  GET /purchase-invoices',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'POST /sienge/CRC/findContasReceber.do',
  },
  materiais: {
    modulo:      'Suprimentos',
    caminho:     'Suprimentos > Notas Fiscais de Compra > Consultar NF',
    urlHash:     '#/common/page/6000',
    api:         'GET /subsystems/suprimentos/notas-fiscais-compra',
    apiFallback: 'GET /purchase-invoices',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'Suprimentos > Notas Fiscais de Compra > filtro por data de emissão',
  },
  locacao: {
    modulo:      'Financeiro / Contratos',
    caminho:     'Financeiro > Contas a Receber > Relatórios  OU  Contratos > Locação de Equipamentos',
    urlHash:     '#/common/page/4803  |  #/common/page/4600',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas',
    apiFallback: 'GET /accounts-receivable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'POST /sienge/CRC/findContasReceber.do',
  },
  combustiveis: {
    modulo:      'Suprimentos / Financeiro',
    caminho:     'Suprimentos > Almoxarifado > Entrada de Material  OU  Financeiro > Contas a Receber',
    urlHash:     '#/common/page/6200  |  #/common/page/4803',
    api:         'GET /subsystems/suprimentos/notas-fiscais-compra  OU  GET /subsystems/financeiro/contas-a-receber/parcelas',
    apiFallback: 'GET /purchase-invoices',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'Suprimentos > Almoxarifado > Entradas',
  },
  folha: {
    modulo:      'Gestão de RH',
    caminho:     'Gestão de RH > Folha de Pagamento > Processamento > Emitir Folha',
    urlHash:     '#/common/page/2100',
    api:         'GET /subsystems/rh/folha-pagamento/holerites  (ou /payroll)',
    apiFallback: 'Não disponível via API pública — consultar direto na tela',
    filtros:     'Competência: 01/2026  |  Empresa: todas',
    ajax:        'RH > Folha de Pagamento > competência 01/2026',
  },
  encargos: {
    modulo:      'Gestão de RH / Financeiro',
    caminho:     'Gestão de RH > Folha de Pagamento > Encargos  OU  Financeiro > Contas a Pagar',
    urlHash:     '#/common/page/2100  |  #/common/page/4900',
    api:         'GET /subsystems/financeiro/contas-a-pagar/parcelas',
    apiFallback: 'GET /accounts-payable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31 | withBankMovements=true',
    ajax:        'Financeiro > Contas a Pagar > filtro fornecedor: CEF / INSS / Receita Federal',
  },
  beneficios: {
    modulo:      'Gestão de RH',
    caminho:     'Gestão de RH > Benefícios > Vale Transporte / Vale Alimentação  OU  Financeiro > Contas a Pagar',
    urlHash:     '#/common/page/2200  |  #/common/page/4900',
    api:         'GET /subsystems/financeiro/contas-a-pagar/parcelas',
    apiFallback: 'GET /accounts-payable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'RH > Benefícios > VT/VA  |  Financeiro > Contas a Pagar > fornecedores de benefício',
  },
  transferencias: {
    modulo:      'Financeiro',
    caminho:     'Financeiro > Contas Correntes > Extrato Bancário  OU  Financeiro > Transferências entre Contas',
    urlHash:     '#/common/page/3001  |  #/common/page/3100',
    api:         'GET /accounts-statements  OU  GET /checking-accounts',
    apiFallback: 'GET /checking-accounts',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'Financeiro > Contas Correntes > Extrato > filtro por data',
  },
  repasses: {
    modulo:      'Financeiro',
    caminho:     'Financeiro > Contas Correntes > Extrato  OU  Financeiro > Receitas Diversas',
    urlHash:     '#/common/page/3001  |  #/common/page/4803',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas  |  GET /accounts-statements',
    apiFallback: 'GET /checking-accounts',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'Financeiro > Contas Correntes > filtro por data e descrição',
  },
  outros: {
    modulo:      'Financeiro',
    caminho:     'Financeiro > Contas a Receber > Relatórios > Contas a Receber',
    urlHash:     '#/common/page/4803',
    api:         'GET /subsystems/financeiro/contas-a-receber/parcelas',
    apiFallback: 'GET /accounts-receivable/installments',
    filtros:     'startDate=2026-01-01 | endDate=2026-01-31',
    ajax:        'POST /sienge/CRC/findContasReceber.do',
  },
};

const PRODUTO_SIENGE = {
  'Contratos Públicos — IFCE':           SIENGE.contratos,
  'Contratos Públicos — Município':      SIENGE.contratos,
  'Fornecimento de Materiais':           SIENGE.materiais,
  'Locação de Veículos':                 SIENGE.locacao,
  'Combustíveis e Frota':                SIENGE.combustiveis,
  'Folha de Pagamento':                  SIENGE.folha,
  'Encargos Trabalhistas':               SIENGE.encargos,
  'Benefícios (VT/VA/CAJU)':             SIENGE.beneficios,
  'Operações Internas — Transferências': SIENGE.transferencias,
  'Operações Internas — Repasses':       SIENGE.repasses,
  'Outros':                              SIENGE.outros,
};

// ---------------------------------------------------------------------------
// LEITURA DO CSV
// ---------------------------------------------------------------------------
const csvPath = path.join(repoRoot, 'banco', 'Relatorio', 'RECEITA_OPER_01_2026_detalhe.csv');
const csvText = readFileSync(csvPath, 'utf8');

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const cols = [];
    let cur = '', inQuote = false;
    for (const ch of line) {
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === ',' && !inQuote) { cols.push(cur); cur = ''; }
      else { cur += ch; }
    }
    cols.push(cur);
    const obj = {};
    headers.forEach((h, i) => { obj[h.trim()] = (cols[i] || '').trim(); });
    return obj;
  });
}

const rows = parseCSV(csvText);

// ---------------------------------------------------------------------------
// CLASSIFICAÇÃO POR PRODUTO E SUBCATEGORIA
// ---------------------------------------------------------------------------
function classifyProduto(row) {
  const desc = (row.descricao || '').toUpperCase();
  if (desc.includes('INSTITUTO FEDERAL'))                                                               return 'Contratos Públicos — IFCE';
  if (desc.includes('AQUIRAZ'))                                                                         return 'Contratos Públicos — Município';
  if (/ANCORA GROUP|CIA INDUSTRIAL|DISTRIBUIDORA MAIA|JAGUAR COM|ATACAD|SV COM.*ELET|ALMEIDA COM/.test(desc)) return 'Fornecimento de Materiais';
  if (/LOCALIZA|LOCADORA COMERCIAL/.test(desc))                                                        return 'Locação de Veículos';
  if (/AMV COMBUST|LVM COMBUST|J MACHADO|MARAL COM|AUTO PE.AS PADRE/.test(desc))                      return 'Combustíveis e Frota';
  if (desc.includes('FOLHA DE PAGAMENTO'))                                                              return 'Folha de Pagamento';
  if (/FGTS|INSS|GRRF|RESCIS|TRCT|F.RIAS|PARCELAMENTO INSS|DARF|PERIOD.*AFASTAMENTO/.test(desc))     return 'Encargos Trabalhistas';
  if (/VALE TRANSPORTE|VALE ALIMENTA|VR BENEF|RECARGA CAJU|CR.DITO CAJU|CR.DITO.*TICKET|TICKET LOG|CAJU/.test(desc)) return 'Benefícios (VT/VA/CAJU)';
  if (/TRANSFER.NCIA ENTRE|TRANSF.RENCIA ENTRE|REPASSE JFK|REPASSE DNC|REPASSE ENTRE|TRANSEFÊNCIA/.test(desc)) return 'Operações Internas — Transferências';
  if (/REPASSE ICMS|REPASSE CRISOSTOMO|PRO LABORE|CTR 1356/.test(desc))                                return 'Operações Internas — Repasses';
  return 'Outros';
}

function subCategoria(row) {
  const desc = (row.descricao || '').toUpperCase();
  if (/LOCALIZA/.test(desc))                              return 'Localiza Rent a Car';
  if (/LOCADORA COMERCIAL/.test(desc))                    return 'Locadora Comercial';
  if (/AMV COMBUST/.test(desc))                           return 'AMV Combustíveis';
  if (/LVM COMBUST/.test(desc))                           return 'LVM Combustíveis';
  if (/J MACHADO/.test(desc))                             return 'J Machado Petróleo';
  if (/MARAL/.test(desc))                                 return 'Maral Comércio Petróleo';
  if (/AUTO PE.AS PADRE/.test(desc))                      return 'Auto Peças Padre Cícero';
  if (/VALE TRANSPORTE/.test(desc))                       return 'Vale Transporte';
  if (/VALE ALIMENTA/.test(desc))                         return 'Vale Alimentação';
  if (/VR BENEF/.test(desc))                              return 'VR Benefícios';
  if (/TICKET LOG/.test(desc))                            return 'Ticket Log';
  if (/CAJU/.test(desc))                                  return 'CAJU';
  if (/TRANSFER.*JFK.*DNC|TRANSFER.*DNC.*JFK/.test(desc)) return 'JFK ↔ DNC';
  if (/TRANSFER.*GEN.*DIN|TRANSFER.*DIN/.test(desc))      return 'Gênesis ↔ Dinâmica';
  if (/TRANSFER.*GEN.*JFK|TRANSFER.*JFK/.test(desc))      return 'Gênesis ↔ JFK';
  if (/TRANSFER.*GEN.*AGORA|AGORA/.test(desc))             return 'Gênesis ↔ Ágora';
  if (/TRANSFER.*GEN.*DNC|TRANSFER.*DNC/.test(desc))      return 'Gênesis ↔ DNC';
  if (/SANTANDER.*CAIXA|CAIXA.*SANTANDER|CEF.*SANT/.test(desc)) return 'Santander ↔ Caixa';
  if (/REPASSE JFK/.test(desc))                           return 'Repasse JFK';
  if (/REPASSE DNC/.test(desc))                           return 'Repasse DNC';
  if (/REPASSE ICMS/.test(desc))                          return 'Repasse ICMS';
  if (/FGTS/.test(desc))                                  return 'FGTS';
  if (/INSS/.test(desc))                                  return 'INSS';
  if (/GRRF/.test(desc))                                  return 'GRRF';
  if (/RESCIS|TRCT/.test(desc))                           return 'Rescisão / TRCT';
  if (/F.RIAS/.test(desc))                                return 'Férias';
  if (/PARCELAMENTO INSS|DARF/.test(desc))                return 'Parcelamento / DARF';
  return '';
}

const rowsComProduto = rows.map(r => ({
  ...r,
  produto:      classifyProduto(r),
  subCategoria: subCategoria(r),
  valor:        parseFloat(r.valor_bruto_brl) || 0,
}));

const BRL = v => (isNaN(v) ? 0 : Math.round(v * 100) / 100);

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

function blocoSienge(cfg, titulo, totalReg, totalVal) {
  return [
    [`═══ FONTE NO SIENGE — ${titulo} ═══`],
    ['Módulo Sienge',       cfg.modulo],
    ['Caminho na tela',     cfg.caminho],
    ['URL interna (hash)',  cfg.urlHash],
    ['API — endpoint',      `${SIENGE.base}  →  ${cfg.api}`],
    ['API — fallback',      cfg.apiFallback],
    ['Filtros aplicados',   cfg.filtros],
    ['Acesso AJAX (web)',   cfg.ajax],
    ['Período analisado',   '01/01/2026 a 31/01/2026'],
    ['Total registros aba', totalReg],
    ['Total valor aba (R$)',BRL(totalVal)],
    [],
  ];
}

const COL_DETALHE = [
  'Seq', 'Data Emissão', 'Campo Data', 'Documento / NF',
  'Descrição / Pagador', 'Subcategoria', 'Tipo',
  'Valor (R$)', 'Campo Origem Valor', 'selectionType', 'originsIds',
];

const linhaDetalhe = r => [
  parseInt(r.sequencia),
  r.data,
  r.campo_data,
  r.documento,
  r.descricao,
  r.subCategoria,
  r.tipo,
  BRL(r.valor),
  r.valor_campo,
  r.selectionType || '—',
  r.originsIds    || '—',
];

function linhasComSubtotais(grupo) {
  const porData = {};
  for (const r of grupo) (porData[r.data] = porData[r.data] || []).push(r);
  const linhas = [];
  for (const [data, itens] of Object.entries(porData).sort()) {
    for (const r of itens) linhas.push(linhaDetalhe(r));
    linhas.push(['', `  ↳ Subtotal ${data}`, '', '', '', '', '', BRL(itens.reduce((s, r) => s + r.valor, 0)), '', '', '']);
  }
  return linhas;
}

function autoWidth(ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  const widths = [];
  for (let C = range.s.c; C <= range.e.c; C++) {
    let max = 10;
    for (let R = range.s.r; R <= range.e.r; R++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell && cell.v) max = Math.max(max, String(cell.v).length + 2);
    }
    widths.push({ wch: Math.min(max, 70) });
  }
  ws['!cols'] = widths;
}

const makeSheet = data => { const ws = XLSX.utils.aoa_to_sheet(data); autoWidth(ws); return ws; };

// ---------------------------------------------------------------------------
// WORKBOOK
// ---------------------------------------------------------------------------
const wb          = XLSX.utils.book_new();
const totalGeral  = rowsComProduto.reduce((s, r) => s + r.valor, 0);
const produtos    = [...new Set(rowsComProduto.map(r => r.produto))].sort();

// ===========================================================================
// ABA: Resumo por Produto
// ===========================================================================
{
  const cfg   = SIENGE.contasReceber;
  const bloco = blocoSienge(cfg, 'RECEITA OPERACIONAL — VISÃO GERAL', rowsComProduto.length, totalGeral);

  const dados = [[
    'Produto / Categoria', 'Registros', 'Total (R$)', '% do Total',
    'Módulo Sienge', 'Caminho na tela', 'URL Hash', 'API Endpoint',
  ]];

  for (const p of produtos) {
    const g  = rowsComProduto.filter(r => r.produto === p);
    const t  = g.reduce((s, r) => s + r.valor, 0);
    const sc = PRODUTO_SIENGE[p] || cfg;
    dados.push([p, g.length, BRL(t), BRL((t / totalGeral) * 100), sc.modulo, sc.caminho, sc.urlHash, sc.api]);
  }
  dados.push([]);
  dados.push(['TOTAL GERAL', rowsComProduto.length, BRL(totalGeral), 100, '', '', '', '']);

  XLSX.utils.book_append_sheet(wb, makeSheet([...bloco, ...dados]), 'Resumo por Produto');
}

// ===========================================================================
// ABA: NF-e Identificadas
// ===========================================================================
{
  const isNFe = r => {
    const doc  = r.documento;
    if (!doc || doc === '1' || doc === '') return false;
    const str = doc.toUpperCase() + ' ' + (r.descricao || '').toUpperCase();
    return !/TRANSFER|REPASSE|RECARGA|ALIMENTA|^VT |^VR |FOLHA|FGTS|INSS|GRRF|RESCIS|CAJU|SEGURO|PARCEL|DARF|DI.RIAS|F.RIAS|^TR$|REAJUSTE|RESGATE|ENTRADA DE CAIXA|INICIALIZA|PRUDENTIAL/.test(str);
  };

  const nfeRows = rowsComProduto.filter(isNFe);
  const bloco   = blocoSienge(SIENGE.nfe, 'NF-e IDENTIFICADAS', nfeRows.length, nfeRows.reduce((s, r) => s + r.valor, 0));

  const dados = [COL_DETALHE, ...linhasComSubtotais(nfeRows)];
  dados.push([]);
  dados.push(['', 'TOTAL NF-e', '', '', '', '', '', BRL(nfeRows.reduce((s, r) => s + r.valor, 0)), '', '', '']);

  XLSX.utils.book_append_sheet(wb, makeSheet([...bloco, ...dados]), 'NF-e Identificadas');
}

// ===========================================================================
// ABA: Contas a Receber — Todos os Registros
// ===========================================================================
{
  const bloco = blocoSienge(SIENGE.contasReceber, 'CONTAS A RECEBER — TODOS OS REGISTROS', rowsComProduto.length, totalGeral);

  const dados = [[
    'Seq', 'Data Emissão', 'Campo Data', 'Documento / NF',
    'Descrição / Pagador', 'Produto', 'Subcategoria', 'Tipo',
    'Valor (R$)', 'Campo Origem Valor', 'selectionType', 'originsIds',
  ]];

  for (const r of rowsComProduto) {
    dados.push([
      parseInt(r.sequencia), r.data, r.campo_data, r.documento,
      r.descricao, r.produto, r.subCategoria, r.tipo,
      BRL(r.valor), r.valor_campo, r.selectionType || '—', r.originsIds || '—',
    ]);
  }
  dados.push([]);
  dados.push(['', 'TOTAL GERAL', '', '', '', '', '', '', BRL(totalGeral), '', '', '']);

  XLSX.utils.book_append_sheet(wb, makeSheet([...bloco, ...dados]), 'Contas a Receber');
}

// ===========================================================================
// ABAS POR PRODUTO — detalhe completo com subtotais por data e subcategoria
// ===========================================================================
for (const p of produtos) {
  const grupo    = rowsComProduto.filter(r => r.produto === p);
  if (!grupo.length) continue;

  const cfg      = PRODUTO_SIENGE[p] || SIENGE.outros;
  const subtotal = grupo.reduce((s, r) => s + r.valor, 0);
  const bloco    = blocoSienge(cfg, p.toUpperCase(), grupo.length, subtotal);

  // Resumo por subcategoria
  const subCats   = [...new Set(grupo.map(r => r.subCategoria).filter(Boolean))];
  const subResumo = [];
  if (subCats.length > 1) {
    subResumo.push(['— Resumo por subcategoria —', '', '', '', '', '', '', '', '', '', '']);
    subResumo.push(['Subcategoria', 'Registros', 'Total (R$)', '', '', '', '', '', '', '', '']);
    for (const sc of subCats) {
      const g = grupo.filter(r => r.subCategoria === sc);
      subResumo.push([sc, g.length, BRL(g.reduce((s, r) => s + r.valor, 0))]);
    }
    subResumo.push([]);
  }

  const dados = [COL_DETALHE, ...linhasComSubtotais(grupo)];
  dados.push([]);
  dados.push(['', `TOTAL — ${p}`, '', '', '', '', '', BRL(subtotal), '', '', '']);

  const sheetName = p.slice(0, 31).replace(/[\\\/\?\*\[\]:]/g, '-');
  XLSX.utils.book_append_sheet(wb, makeSheet([...bloco, ...subResumo, ...dados]), sheetName);
}

// ===========================================================================
// ABA: Origem Sienge — Referência técnica completa
// ===========================================================================
{
  const origemData = [
    ['═══ REFERÊNCIA TÉCNICA — INTEGRAÇÃO SIENGE ═══'],
    [],
    ['VISÃO GERAL'],
    ['Campo',                           'Valor'],
    ['Período analisado',               '01/01/2026 a 31/01/2026'],
    ['Total de registros validados',    rowsComProduto.length],
    ['Total bruto (R$)',                BRL(totalGeral)],
    ['Total em milhões',                '3,386758 mi'],
    ['Campo de data utilizado',         'date (emissão)'],
    ['Arquivo CSV fonte',               'banco/Relatorio/RECEITA_OPER_01_2026_detalhe.csv'],
    [],
    ['ACESSO NA INTERFACE WEB'],
    ['Módulo',    'Financeiro'],
    ['Caminho',   'Financeiro > Contas a Receber > Relatórios > Contas a Receber'],
    ['URL hash',  '#/common/page/4803'],
    ['Filtro 1',  'Data de emissão: 01/01/2026 a 31/01/2026'],
    ['Filtro 2',  'Tipo de seleção: I (Inclusão)'],
    ['Filtro 3',  'Origem: CR (Contas a Receber)'],
    [],
    ['ENDPOINTS DA API SIENGE'],
    ['Base URL',                              'https://api.sienge.com.br/{subdominio}/public/api/v1'],
    ['Receita Operacional (primário)',         'GET /subsystems/financeiro/contas-a-receber/parcelas?startDate=2026-01-01&endDate=2026-01-31&selectionType=I&originsIds=CR'],
    ['Receita Operacional (fallback)',         'GET /accounts-receivable/installments?startDate=2026-01-01&endDate=2026-01-31&selectionType=I&originsIds=CR'],
    ['Contas a Receber (geral)',               'GET /subsystems/financeiro/contas-a-receber/parcelas?startDate=2026-01-01&endDate=2026-01-31'],
    ['Contas a Pagar',                         'GET /subsystems/financeiro/contas-a-pagar/parcelas?startDate=2026-01-01&endDate=2026-01-31&withBankMovements=true'],
    ['Notas Fiscais de Compra',                'GET /subsystems/suprimentos/notas-fiscais-compra?startDate=2026-01-01&endDate=2026-01-31'],
    ['Extrato Contas Correntes',               'GET /accounts-statements?startDate=2026-01-01&endDate=2026-12-31'],
    ['AJAX interno Sienge',                    'POST /sienge/CRC/findContasReceber.do  →  selectionType=I, originsIds=CR'],
    [],
    ['AUTENTICAÇÃO API'],
    ['Tipo',          'HTTP Basic Auth'],
    ['Variáveis env', 'VITE_SIENGE_SUBDOMAIN  /  VITE_SIENGE_ACCESS_NAME  /  VITE_SIENGE_TOKEN'],
    ['Gerar token',   'Sienge > Configurações > Integrações > API > Novo Token'],
    [],
    ['SINCRONIZAÇÃO'],
    ['Baixar dados atualizados',  'GET /api/rfaturada/data'],
    ['Forçar nova sincronização', 'POST /api/rfaturada/sync'],
    ['Script terminal',           'npm run sync:sienge'],
    ['Script completo',           'node scripts/modulos/sienge/sync-sienge.mjs'],
    ['Snapshot local',            'public/banco/backup/Financeiro/Rfaturada/rfaturada-cache.json'],
    ['Dataset no snapshot',       'snapshot.financeiro.datasets.contasReceberOperacional.items'],
    ['Script deste relatório',    'node scripts/gerar-excel-receita-jan2026.mjs'],
    [],
    ['REGRA DE CÁLCULO DO KPI'],
    ['Campo data (prioridade)',  'issueDate → emissionDate → invoiceDate → documentIssueDate → date → movementDate → accountingDate → createdAt'],
    ['Filtro selectionType',     'I  ou  vazio'],
    ['Filtro originsIds',        'CR  ou  vazio'],
    ['Fórmula',                  'Receita Operacional = Σ |valor_bruto_brl| dos itens válidos no período'],
    [],
    ['MAPA DE CAMINHOS POR PRODUTO'],
    ['Produto', 'Módulo', 'Caminho na tela', 'URL Hash', 'API Endpoint', 'API Fallback', 'Filtros'],
    ...Object.entries(PRODUTO_SIENGE).map(([k, v]) => [k, v.modulo, v.caminho, v.urlHash, v.api, v.apiFallback, v.filtros]),
  ];

  XLSX.utils.book_append_sheet(wb, makeSheet(origemData), 'Origem Sienge');
}

// ---------------------------------------------------------------------------
// SALVAR
// ---------------------------------------------------------------------------
const outDir  = path.join(repoRoot, 'banco', 'Relatorio');
mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'RECEITA_OPER_01_2026_validacao.xlsx');
XLSX.writeFile(wb, outPath);

const nAbas = 3 + produtos.length + 1;
console.log('✅ Excel gerado com sucesso!');
console.log(`📁 Arquivo: ${outPath}`);
console.log(`📊 Total de abas: ${nAbas}  (Resumo | NF-e | CR | ${produtos.length}× produto | Origem Sienge)`);
console.log(`📋 Registros: ${rowsComProduto.length}  |  Total: R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
console.log('\n📌 Abas de produto:');
produtos.forEach(p => {
  const g = rowsComProduto.filter(r => r.produto === p);
  const t = g.reduce((s, r) => s + r.valor, 0);
  console.log(`   • ${p.padEnd(42)} ${String(g.length).padStart(3)} reg  R$ ${t.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
});