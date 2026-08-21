# Apresentacao - KPI Financeiro (Dinamica)

## Slide 1 - Abertura Executiva

Titulo do slide:

- KPI Financeiro - periodo exibido no painel

Mensagem principal:

- Leitura executiva com 7 cards: Receitas Operacionais, Recebimento (Caixa), Custo Real Acumulado, Margem Real, F.C. Projetado, F.C. Real e Desvio Orcamentario.
- Fonte principal: Sienge API + backup local sincronizado.

Fala sugerida (30s):

"Diretoria, esta visao separa faturamento, entrada real de caixa e diferenca entre projetado e realizado, com trilha completa de origem no Sienge."

---

## Slide 2 - Valores do Print (Resumo Executivo)

Periodo base do painel:

- Ultimos 30 dias (16/06/2026 a 16/07/2026).

Valores apresentados:

1. Receitas Operacionais: R$ 11,84 Milhões
2. Recebimento (Caixa): R$ 6,20 Milhões
3. Custo Real Acumulado: R$ 140 Mil
4. Margem Real: 98,86%
5. F.C. Projetado: R$ 6,27 Milhões
6. F.C. Real: R$ 910 Mil
7. Desvio Orcamentario: -85,4%

Observacoes de leitura (como no card):

- Receitas Operacionais: comparativo contextualizado (mes anterior ou periodo anterior, conforme preset).
- Recebimento (Caixa): Entradas de caixa no periodo.
- Custo Real Acumulado: Sem comparativo calculado.
- Margem Real: Margem calculada por dados reais.
- F.C. Projetado: Recebimentos projetados - Pagamentos projetados (detalhado no card).
- F.C. Real: acumulado.
- Desvio Orcamentario: inclui rastreio de documentos alterados quando houver vinculo.

Conferencia cruzada por preset do cabecalho (auditado em banco/Relatorio/presentation-kpis.json):

- Ultimos 30 dias (16/06 a 16/07): Receita R$ 11,84 Milhões | Caixa R$ 6,20 Milhões | Custo Real R$ 140 Mil | Margem 98,86% | FC Projetado R$ 6,27 Milhões | FC Real R$ 910 Mil | Desvio -85,4% | Comparativo Receita: +500,0% (contexto: periodo anterior)
- Mes atual (01/07 a 16/07): Receita R$ 5,90 Milhões | Caixa R$ 4,43 Milhões | Custo Real R$ 90 Mil | Margem 98,52% | FC Projetado R$ 4,48 Milhões | FC Real R$ 2,19 Milhões | Desvio -51,0% | Comparativo Receita: +500,0% (contexto: mes anterior)
- Trimestre (16/05 a 16/07): Receita R$ 19,97 Milhões | Caixa R$ 10,43 Milhões | Custo Real R$ 220 Mil | Margem 98,88% | FC Projetado R$ 10,73 Milhões | FC Real R$ -430 Mil | Desvio -104,0% | Comparativo Receita: +500,0% (contexto: periodo anterior)

---

## Slide 3 - Fonte Sienge e API por KPI

### 1) Receitas Operacionais (R$ 11,84 Milhões)

Origem no Sienge:

- Financeiro > Caixa/Bancos (movimentacoes por emissao/projecao)


Regra:

- Soma entradas por data de emissao no periodo selecionado.

### 2) Recebimento (Caixa) (R$ 6,20 Milhões)

Origem no Sienge:

- Financeiro > Extrato de Contas


Regra:

- Soma das entradas efetivas no extrato no periodo.

### 3) Custo Real Acumulado (R$ 140 Mil)

Origem no Sienge:

- Financeiro > Extrato / movimentos com consumo de estoque e vinculo de obra

Regra:

- Entra somente consumo validado com vinculo de obra.

### 4) Margem Real (98,86%)

Regra executiva:

- Margem Real = ((Receitas Operacionais - Custo Real Acumulado) / Receitas Operacionais) * 100

Fonte:

- Derivada dos mesmos datasets dos itens 1 e 3.

### 5) F.C. Projetado (R$ 6,27 Milhões)

Origem no Sienge:

- Financeiro > previsoes de recebimentos e pagamentos


Regra:

- F.C. Projetado = Provisao Recebimentos - Provisao Pagamentos.
- O card exibe o detalhamento dos dois componentes (recebimentos projetados e pagamentos projetados) para transparencia executiva.

### 6) F.C. Real (R$ 910 Mil)

Origem no Sienge:

- Financeiro > Extrato de Contas

Fonte API / dataset:

- Dataset: extratoContas
- Endpoint: /accounts-statements

Regra:

- F.C. Real = Entradas reais - Saidas reais no periodo.

### 7) Desvio Orcamentario (-85,4%)

Regra executiva:

- Desvio (%) = ((F.C. Real - F.C. Projetado) / |F.C. Projetado|) * 100

Fonte:

- Derivado dos KPIs de F.C. Projetado e F.C. Real.
- O card traz resumo de rastreio de alteracoes em documentos quando ha vinculo tecnico disponivel (ex.: documentNumber/id/billId/modifiedAt).


---

## Slide 5 - Fechamento para Diretoria

Mensagem de fechamento:

- O painel mostra o ciclo completo: emissao, caixa realizado, custo real validado e desvio de fluxo.
- Os valores do print estao rastreados por origem (Sienge/API) e por caminho local de consolidacao.

Fala sugerida (30s):

"Com essa trilha, a diretoria consegue confiar no numero exibido e no caminho de auditoria do dado, do Sienge ate o card final."

---

## Anexo A - Fala de 3 Minutos (Diretoria)

Roteiro curto (objetivo):

"Diretoria, no periodo exibido no painel (Ultimos 30 dias), os sete indicadores financeiros mostram o seguinte: Receitas Operacionais em R$ 11,84 Milhões, Recebimento em Caixa em R$ 6,20 Milhões, Custo Real Acumulado em R$ 140 Mil, Margem Real em 98,86%, Fluxo de Caixa Projetado em R$ 6,27 Milhões, Fluxo de Caixa Real em R$ 910 Mil e Desvio Orcamentario em -85,4%.

Aqui a leitura correta e separar emissao e caixa: receita operacional nao e o mesmo que recebimento efetivo. Em paralelo, o custo real foi calculado com base validada de consumo e vinculo de obra. Com isso, a margem real reflete dado efetivo e auditavel.

No fluxo de caixa, o ponto de atencao e o desvio entre projetado e realizado. Agora o card explicita as provisoes de recebimentos e pagamentos no projetado e apresenta rastreio de alteracoes de documentos quando houver vinculo, melhorando a capacidade de auditoria. Todos os numeros tem trilha de origem no Sienge e caminho tecnico de consolidacao para validacao do setor."

---

## Anexo B - Caminhos no Sienge para Validacao do Setor

Base da API publica usada na sincronizacao:

- https://api.sienge.com.br/{subdominio}/public/api/v1

### Caminhos funcionais no Sienge (tela)

1. Receitas Operacionais
- Financeiro > Caixa e Bancos > Movimentacoes

2. Recebimento (Caixa) e F.C. Real
- Financeiro > Extrato de Contas

3. F.C. Projetado (pagamentos)
- Financeiro > Contas a Pagar > Parcelas

4. F.C. Projetado (recebimentos)
- Financeiro > Contas a Receber > Parcelas

5. Custo Real Acumulado
- Financeiro > Extrato de Contas (com filtros de consumo/transferencia/estoque e vinculo de centro de custo)

6. Apoio de conferencias fiscais (quando aplicavel no periodo)
- Suprimentos > Compras > Relatorios > Notas Fiscais de Compra > Relacao de Notas Fiscais

