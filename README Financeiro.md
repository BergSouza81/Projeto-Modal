# README Financeiro

## 1. Objetivo do modulo

Este documento cobre somente o modulo Financeiro do sistema.
Ele explica:
- quais dados entram do Sienge,
- quais campos aparecem na tela,
- onde cada campo e preenchido no codigo,
- quais formulas sao usadas nos calculos.

## 2. Onde o modulo e renderizado

- Tela principal: aba Financeiro
- Componente: src/components/FinancialDashboard.tsx
- Montagem dos dados na tela: src/App.tsx

Fluxo de dados da aba:
1. App monta o objeto data da aba Financeiro em src/App.tsx.
2. Esse objeto vem de buildDashboardDataFromSnapshot(snapshot, filters) em src/bancoData.ts.
3. Algumas secoes sao sobrescritas por funcoes especificas:
   - buildFinanceResults
   - buildFluxoCaixaDetalhado
   - buildIndicadoresFinanceiros
   - buildUltimasMovimentacoes
   - buildFinanceiroMensal

## 3. Fontes de dados (entrada)

As principais entradas do Financeiro em src/bancoData.ts sao:
- compras.items
- financeiro.datasets.extratoContas.items
- financeiro.datasets.contasCorrentes.items
- financeiro.datasets.saldosContas.items
- financeiro.datasets.notasFiscaisCompra.items
- financeiro.datasets.contasPagarParcelas.items
- financeiro.datasets.movimentacoesCaixaBancos.items
- financeiro.datasets.custoReal.items

Dados de backup local usados no filtro/atualizacao:
- /api/nfpg/data e /api/nfpg/sync
- /api/rfaturada/data e /api/rfaturada/sync
- /api/custoreal/data e /api/custoreal/sync

## 4. Dicionario de campos da tela Financeiro

### 4.1 KPIs (topo)

Campos exibidos (tipo KPIData):
- receitaContratada (nome exibido na UI: Receitas Operacionais)
- receitaContratadaVsMesAnterior
- receitaFaturada (nome exibido na UI: Recebimento (Caixa))
- custoPrevisto
- custoReal
- margemReal
- fluxoCaixaProjetado
- fluxoCaixaReal
- desvioOrcamentario (nome exibido na UI: Desvio de Caixa)

### 4.2 Indicadores auxiliares de auditoria

Campos exibidos na lista de indicadores e no mini painel:
- Consumo de estoque validado (reg.)
- Consumo descartado sem vinculo (reg.)

## 5. Regras de calculo (detalhadas)

### 5.0 Modo estrito de producao

O Financeiro esta configurado em modo estrito para producao:
- sem multiplicadores heurísticos de estimativa para KPIs financeiros;
- sem projecoes por media historica para meses futuros;
- calculos baseados somente em datasets reais sincronizados do Sienge (ou backup local sincronizado desses datasets);
- sincronizacao com falha explicita quando endpoint principal nao responde.

### 5.1 Receitas Operacionais (campo receitaContratada)

Definicao funcional:
- Valor de faturamento operacional por data de emissao.

Pagina Sienge de referencia:
- Financeiro > Contas a Receber > Relatorios > Contas a Receber
- URL interna: #/common/page/4803
- endpoint da consulta: POST /sienge/CRC/findContasReceber.do
- download automatizado dos dados: GET /api/rfaturada/data (sync em /api/rfaturada/sync)

Origem principal:
- contasReceberOperacional (backup Rfaturada sincronizado a partir de Contas a Receber por emissao).

Campos utilizados:
- data de emissao: issueDate, emissionDate, invoiceDate, documentIssueDate
- fallback de data: date, movementDate, accountingDate, createdAt
- classificacao: type, movementType, entryType
- valor: value, amount
- identificacao de NF: documentNumber, description, history, notes, documentType, sourceDocumentType, documentOrigin, originType, invoiceNumber, nfNumber, nfeNumber, documentId, title

Regra (governanca vigente):
1. Filtra o periodo selecionado.
2. Consulta o endpoint de Contas a Receber com selectionType=I e originsIds=CR.
3. Soma por data de emissao.
4. Usa fallback legado somente se a base de Contas a Receber nao estiver disponivel.
5. Converte para milhoes no KPI.

Criterios de inclusao/exclusao:
- inclui: faturamento operacional por emissao retornado pelo relatorio Contas a Receber.
- exclui: movimentos de caixa, liquidacoes e ajustes que nao venham da consulta de emissao.

Objetivo de controle:
- alinhar receita operacional com faturamento fiscal por emissao, separando de caixa.
- evitar inflar receita operacional com entradas nao fiscais.

### 5.2 Receitas Operacionais vs mes anterior

Regra:
- ((valorAtual - valorMesAnterior) / valorMesAnterior) * 100
- retorna null quando base anterior for invalida ou residual.

### 5.3 Recebimento (Caixa) (campo receitaFaturada)

Definicao funcional:
- Entrada real de caixa no periodo.

Fonte Sienge e API local:
- origem funcional: Extrato / Movimentacoes Bancarias
- endpoint Sienge: /accounts-statements
- download automatizado: GET /api/rfaturada/data
- sincronizacao: POST /api/rfaturada/sync

Origem:
- extratoContas.

Regra:
1. Filtra por date no periodo.
2. Considera apenas entradas reais.
3. Soma value/amount.
4. Converte para milhoes no KPI.

### 5.4 Custo Previsto (campo custoPrevisto)

Origem:
- contasPagarParcelas em aberto/parcial por vencimento.

Regra:
1. Filtra dueDate no periodo.
2. Soma saldo remanescente das parcelas.
3. Converte para milhoes no KPI.

### 5.5 Custo Real Acumulado (campo custoReal)

Definicao funcional:
- Custo real por consumo de estoque efetivo na obra.

Origem:
- financeiro.datasets.custoReal (backup CustoReal).
- sync origem: /accounts-statements.

Validacao de veracidade aplicada:
1. Inclui somente eventos com sinal de transferencia/consumo de estoque e saida.
2. Exige vinculo de obra/c.custo (destinationCostCenterId, costCenterId, buildingId ou destino extraido da descricao).
3. Exclui registros sem vinculo confiavel.

Regra do KPI:
1. Soma eventos validados com data <= fim do periodo (acumulado ate a data de corte).
2. Respeita filtro da obra selecionada.
3. Converte para milhoes.

Observacao importante:
- Nao ha fallback de compras para custo real.

### 5.6 Margem Real (campo margemReal)

Formula:
- Margem Real (%) = ((Receitas Operacionais - Custo Real) / Receitas Operacionais) * 100

### 5.7 FC Projetado e FC Real

FC Projetado:
- provisaoRecebimentos - provisaoPagamentos

Onde:
- provisaoRecebimentos: entradas previstas de contas a receber no periodo.
- provisaoPagamentos: contas a pagar em aberto/parcial por vencimento no periodo.

FC Real:
- entradas reais - saidas reais no extratoContas no periodo.

### 5.8 Desvio de Caixa (campo desvioOrcamentario)

Definicao funcional:
- Diferenca percentual entre FC Real e FC Projetado.

Formula:
- ((FC Real - FC Projetado) / |FC Projetado|) * 100
- se FC Projetado = 0, retorna 0.

## 6. Resiliencia e arquivos de backup

Quando endpoint financeiro nao responde:
- o sistema tenta leitura local do backup;
- syncError e mantido no cache/state para rastreabilidade.

Arquivos de backup relevantes:
- public/banco/backup/NFpg/nfpg-cache.json
- public/banco/backup/NFpg/sync-state.json
- public/banco/backup/Rfaturada/rfaturada-cache.json
- public/banco/backup/Rfaturada/sync-state.json
- public/banco/backup/CustoReal/custo-real-cache.json
- public/banco/backup/CustoReal/sync-state.json
- public/banco/backup/CustoReal/CustoReal.xlsx

## 7. Mapa rapido: campo -> onde e preenchido

- kpis.* (financeiro): src/bancoData.ts, funcao buildDashboardDataFromSnapshot
- financeResults: src/bancoData.ts, funcao buildFinanceResults
- fluxoCaixaDetalhado: src/bancoData.ts, funcao buildFluxoCaixaDetalhado
- indicadoresFinanceiros: src/bancoData.ts, funcao buildIndicadoresFinanceiros
- ultimasMovimentacoes: src/bancoData.ts, funcao buildUltimasMovimentacoes
- mini painel de auditoria: src/components/FinancialDashboard.tsx

## 8. Validacao recente

Cenario de validacao executado:
- Janela: 13/06/2026 a 13/07/2026
- Escopo: obra "Todas" e varredura por todas as obras disponiveis

Checks realizados:
1. sync manual dos tres modulos (NFpg, Rfaturada, CustoReal) com retorno ok.
2. validacao automatica de KPIs para o filtro da tela.
3. validacao da formula de desvio de caixa em todas as obras.

Observacao:
- Diferencas entre print antigo e valor atual podem ocorrer apos sync incremental do Sienge.
- Nesse caso, o valor correto e o sincronizado mais recente.
