# Roteiro de Fala (5 Minutos) - Financeiro Atualizado

## Abertura (30-40 segundos)

"Diretoria, a leitura financeira agora separa claramente faturamento por emissao, recebimento em caixa e desvio entre previsao e realizado. A base e 100% Sienge com backup local sincronizado e auditavel."

---

## Mensagem-Chave 1 - Receitas Operacionais

Fala sugerida:

"Receitas Operacionais representam o faturamento emitido no periodo. Nao e caixa recebido; e emissao de receita operacional."

Origem no Sienge:

1. Dataset no sistema: movimentacoesCaixaBancos (backup Rfaturada)
2. Datas usadas para emissao:
- issueDate, emissionDate, invoiceDate, documentIssueDate
3. Valor usado:
- value, amount

Regra resumida:

- Soma apenas movimentos de entrada por data de emissao.
- Fallback controlado para base fiscal (NF/parcelas) quando emissao estiver ausente no periodo.

---

## Mensagem-Chave 2 - Recebimento (Caixa)

Fala sugerida:

"Recebimento e o caixa que entrou de fato no periodo, com base em extrato."

Origem no Sienge:

1. Dataset: extratoContas
2. Campos principais:
- date
- type/statementType
- value/amount

Regra resumida:

- Soma das entradas reais no extrato do periodo.

---

## Mensagem-Chave 3 - FC Projetado, FC Real e Desvio de Caixa

Fala sugerida:

"O FC Projetado e montado por provisoes de recebimentos menos provisoes de pagamentos. O FC Real vem do extrato. O Desvio mostra a diferenca percentual entre o que foi projetado e o que aconteceu no caixa."

Regras resumidas:

- FC Projetado = provisaoRecebimentos - provisaoPagamentos
- FC Real = entradasReais - saidasReais
- Desvio de Caixa (%) = ((FC Real - FC Projetado) / |FC Projetado|) * 100

Fontes:

- Provisao de recebimentos: movimentacoes de contas a receber
- Provisao de pagamentos: contas a pagar em aberto/parcial por vencimento
- Realizado: extrato bancario

---

## Mensagem-Chave 4 - Custo Real Acumulado e Margem Real

Fala sugerida:

"Custo Real agora considera somente consumo de estoque validado e vinculado a obra. Com isso, a Margem Real passa a refletir com mais fidelidade faturamento operacional versus custo efetivo de consumo."

Origem no Sienge:

1. Endpoint usado no sync Custo Real: /accounts-statements
2. Sinais de consumo:
- statementType/statementTypeNotes/description com transferencia/estoque
3. Vinculo de obra:
- destinationCostCenterId/costCenterId (ex.: descricao Origem X - Destino Y)

Regras resumidas:

- Inclui apenas consumo de estoque (saida) com vinculo de obra.
- Exclui registros sem vinculo confiavel.
- Margem Real (%) = ((Receitas Operacionais - Custo Real) / Receitas Operacionais) * 100

---

## Auditoria em Tempo Real

No painel Financeiro ha dois contadores executivos:

- Consumo de estoque validado (reg.)
- Consumo descartado sem vinculo (reg.)

Leitura:

- Validado alto + descartado baixo: qualidade de dado adequada.
- Descartado alto: revisar parametrizacao de centro de custo/destino no ERP.

---

## Fechamento de Decisao (40-60 segundos)

"A decisao de diretoria deve acompanhar a cadeia completa: emissao (Receitas Operacionais), conversao em caixa (Recebimento), previsao x realizado (FC/Desvio) e consumo real de estoque por obra (Custo Real). Essa leitura elimina ruido e acelera acao corretiva."

---

## Onde Isso e Calculado no Sistema

- Consolidacao principal: src/bancoData.ts
- Sincronizacao Sienge/backup: vite.config.ts
- Entrada por periodo e merge: src/App.tsx
- Exibicao executiva financeira: src/components/FinancialDashboard.tsx
