# Detalhamento Financeiro

## Caminho no Sienge
- Contas a receber > Relatorios > Outros Relatorios > Faturamento
- A receita operacional usada no aplicativo vem da base consolidada de Contas a Receber com recorte por emissao.

## Regra da Receita Operacional
- Fonte principal no aplicativo: snapshot.financeiro.datasets.contasReceberOperacional.items
- Regra de inclusao: selectionType igual a I ou vazio, com originsIds contendo CR ou vazio
- Regra de exclusao: movimentos internos como transferencia, repasse, ajuste, resgate, saldo inicial, entrada de caixa e CTR 1356

## Formula da Receita Operacional
- Receita Operacional = soma dos valores brutos validos no periodo
- Campo de valor usado: value ou amount, sempre em valor absoluto
- Prioridade de data: issueDate, emissionDate, invoiceDate, documentIssueDate, date, movementDate, accountingDate, createdAt
- Se a base de Contas a Receber nao estiver disponivel, o app usa o fallback legado apenas para manter o painel coerente

## Diferenca entre bruto e liquido
- Valor bruto: total faturado antes de retencoes, abatimentos e ajustes financeiros
- Valor liquido: total apos desconto de impostos, retencoes e outros abatimentos aplicados na origem
- No aplicativo, o operacional mostra as duas colunas para conferencia: valor bruto e valor liquido
- O card principal de Receitas Operacionais usa o valor bruto validado para refletir a receita emitida no periodo
- O valor liquido aparece no detalhamento para permitir a comparacao com o bruto e a conferencia dos abatimentos

## Onde isso aparece no aplicativo
- Card principal de Receitas Operacionais: usa kpis.receitaContratadaValor no componente FinancialDashboard
- Campo de exibição principal do KPI: kpis.receitaContratadaValor, com fallback para kpis.receitaContratada convertido para reais
- Bloco de relatório detalhado do operacional: exibe as colunas valor bruto e valor liquido por registro
- Formula exibida no relatorio: soma dos valores brutos validos no periodo, com detalhamento dos valores liquido e bruto por registro
- Fonte lida pelo aplicativo: bancoData monta kpis.receitaContratada e kpis.receitaContratadaValor a partir de contasReceberOperacional
- Card projetado de fluxo de caixa: continua usando a mesma base de receita, mas em formato abreviado por milhoes

## Arquivos que alimentam o Financeiro
- src/App.tsx: aplica empresa, obra e periodo no snapshot carregado e repassa o estado ao painel financeiro
- src/bancoData.ts: monta kpis.receitaContratada e kpis.receitaContratadaValor a partir de contasReceberOperacional
- src/components/FinancialDashboard.tsx: imprime o relatório, filtra a visualizacao e exibe os campos bruto e liquido
- src/types.ts: define os campos usados pelo KPI e pelo relatorio
- scripts/modulos/sienge/sync-sienge.mjs: sincroniza e grava os dados do financeiro em banco/ e public/banco/
- scripts/gerar-receita-operacional-dinamica-validada.mjs: gera a base validada da Dinamica por data de emissao
- scripts/rebuild-receita-operacional-folder.mjs: recompõe as pastas e workbooks de Receita Operacional por empresa
- banco/Financeiro/ReceitaOperacional/Receitas Operacionais - DINAMICA EMPREENDIMENTOS.xlsx: workbook validado usado como base de conferencia
- banco/Relatorio/RECEITA_OPER_01_2026_analitico.md: relatorio consolidado da validacao de janeiro
- banco/Relatorio/RECEITA_OPER_01_2026_detalhe.csv: detalhamento linha a linha da validacao

## Observacao
- O valor do card principal deve refletir o total bruto validado do periodo selecionado
- Os demais indicadores financeiros podem continuar exibidos em formato abreviado quando apropriado
