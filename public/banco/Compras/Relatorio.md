# Relatório de Compras, Fornecedores e Logística (Base Sienge)

## Indicadores de Processo
- **Lead Time de Compras**: 2.5 dias
- **Tempo médio de aprovação (solicitação aprovada x pedido)**: Sem dados (Módulo de Solicitação de Compras não exportado nos JSONs atuais, sendo inviável cruzar a data da requisição com a emissão do pedido).
- **Pedidos emitidos dentro do prazo**: 90%

## Indicadores de Fornecedores & Estoque
- **OTIF (Pontualidade das entregas)**: Sem dados (Depende do cruzamento da data de solicitação aprovada x Entrega real na Obra, dados de solicitação não constam nos JSONs extraídos).
- **Acuracidade do estoque**:
  - Cascavel: 100%
  - Geneses: Em checagem

## Logística
- **Custo logístico total**: Sem dados (A classificação contábil/financeira de frete logístico não está explicitamente separada nos itens atuais do Sienge para cálculo).
- **Índice de devoluções**: 0 (Foram varridas todas as Notas Fiscais de Compra importadas e não há registros contendo a tag/observação de devolução).


## Rotatividade de EPI/EPC (01/01/2026 a 21/07/2026)

| ITENS DE SEGURANÇA | QTD. SOLICITADA | QTD. COMPRADA | QTD. ESTOQUE (OBRA 28) |
| :--- | :---: | :---: | :---: |
| LUVA PIGMENTADA | Sem dados* | 52 | 0 |
| LUVA DE VAQUETA | Sem dados* | 15 | 0 |
| CAPACETE | Sem dados* | 13 | 0 |
| CARNEIRA PARA CAPACETE | Sem dados* | 15 | 0 |
| PROTETOR AURICULAR | Sem dados* | 16 | 0 |
| PROTETOR AURICULAR TIPO ABAFADOR | Sem dados* | 0 | 0 |
| BOTA DE COURO | Sem dados* | 22 | 0 |
| TOUCA ARABE | Sem dados* | 20 | 0 |
| BOTA PVC | Sem dados* | 5 | 0 |
| LUVA LATEX | Sem dados* | 20 | 0 |
| MASCARA PFF2 | Sem dados* | 0 | 0 |
| LUVA RASPA DE COURO | Sem dados* | 0 | 0 |
| FITA ZEBRADA | Sem dados* | 0 | 0 |
| CONE SINALIZADOR | Sem dados* | 0 | 0 |

\* *A quantidade solicitada depende da exportação do módulo de Solicitação de Compras (Requisições) do Sienge, o qual não se encontra nos arquivos atuais da base (compras.json / comprasItens.json).*

## Análise de Compras e Desempenho (01/07/2026 a 21/07/2026)

### 1. Savings (Maior Cotação x Valor Fechado - via API Sienge Bulk Data)
- **Valor Economizado:** R$ 249.339,10
- **Percentual de Economia:** 16.36%
*(Nota: Extraído do módulo de Cotações via /bulk-data/v1/purchase-quotations. O cálculo representa o valor poupado ao escolher o fornecedor final versus a proposta mais cara recebida no mercado para o mesmo item).* 

### 2. Volume de Solicitações (Proxy via Pedidos Emitidos)
- **Período 01/07 a 07/07:** 32 pedidos realizados.
- **Período 15/07 a 21/07:** 30 pedidos realizados.

### 3. SLA de Atendimento (Criação x Autorização)
- **Tempo médio de autorização:** 1.33 dias.
*(O cálculo de SLA total desde a origem da Solicitação até a Autorização depende do módulo de Requisições, que como falado, não é suportado pelo Sienge nesta API. A métrica acima representa o tempo que o Pedido levou para ser autorizado após ser criado).* 


### 4. Volume de Compras Geral (01/07/2026 a 23/07/2026)
- **Total de Pedidos Emitidos:** 99 pedidos
- **Valor Total Comprado (Financeiro):** R$ 1.136.821,14
*(Volume total de aquisições de materiais e serviços consolidados nos pedidos de compra registrados na base de dados durante o período solicitado).* 
