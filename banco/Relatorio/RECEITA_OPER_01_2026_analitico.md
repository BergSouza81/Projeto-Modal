# RECEITA OPER - 01/2026

## Objetivo
Validar, com rastreabilidade de origem, a Receita Operacional do periodo de 01/01/2026 a 01/31/2026.

## Origem no Sienge
- Caminho funcional: Financeiro > Contas a Receber > Relatorios > Contas a Receber
- URL interna: #/common/page/4803
- Endpoint de consulta: POST /sienge/CRC/findContasReceber.do
- Filtro aplicado na regra atual: selectionType=I / originsIds=CR
- Download automatizado: GET /api/rfaturada/data
- Sincronizacao: POST /api/rfaturada/sync

## Regra de calculo
- Fonte do KPI: snapshot.financeiro.datasets.contasReceberOperacional.items
- Fallback legado somente quando a base de Contas a Receber nao estiver disponivel.
- Data usada: prioridade para issueDate, emissionDate, invoiceDate, documentIssueDate, date, movementDate, accountingDate e createdAt.
- Soma usada: valor absoluto de value ou amount, em reais.
- Formula final: Receita Operacional = soma dos itens validos no periodo.

## Resultado validado
- Periodo analisado: 01/01/2026 a 31/01/2026
- Quantidade de registros validos: 192
- Total bruto validado: R$ 1.419.716,19
- Total em milhoes para o KPI: 1,419716 mi

## Leitura campo a campo
- data: data de emissao usada no filtro do periodo.
- campo_data: qual campo da origem forneceu a data valida.
- documento: identificacao do documento/receita na origem.
- descricao: descricao livre do lancamento, consolidada de description/history/notes/title quando disponivel.
- tipo: classificacao textual usada no filtro de entrada/saida.
- valor_bruto_brl: valor monetario utilizado no somatorio.
- valor_campo: campo numerico que alimentou o valor bruto.
- selectionType: precisa ser I ou vazio para entrar na regra atual.
- originsIds: precisa conter CR ou estar vazio para entrar na regra atual.

## Arquivo detalhado
- CSV com o valor por valor: RECEITA_OPER_01_2026_detalhe.csv

## Observacao de auditoria
Esse material foi montado para conferencia do financeiro, com o mesmo filtro e a mesma fonte que alimentam o KPI no aplicativo.
