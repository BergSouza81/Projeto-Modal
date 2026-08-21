# Extração de Dados: Recebimento Caixa (Sienge)

Este diretório armazena os backups em Excel (`.xlsx`) dos **Recebimentos de Caixa**, gerados diretamente a partir do painel (KPI "Recebimento (Caixa)").

## Origem dos Dados (Sienge API)

Os dados são consumidos em tempo real (ou via cache de sincronização) através da API oficial do Sienge. O túnel configurado (`fetchBankMovementsStrict` em `vite.config.ts`) interroga os seguintes endpoints:

1. `/accounts-statements` (Extrato Bancário e Movimentações)
   * **Caminho no Sienge (Web):** *Financeiro > Controle de Caixa e Bancos > Extrato de Contas* ou *Movimentações Bancárias*
2. `/subsystems/financeiro/contas-a-receber/parcelas` (Contas a Receber - baixadas)
   * **Caminho no Sienge (Web):** *Financeiro > Contas a Receber > Títulos (com status Baixado)*
3. `/accounts-receivable/installments` (Recebíveis consolidados)
   * **Caminho no Sienge (Web):** *Financeiro > Contas a Receber > Relatórios > Faturamento / Extrato de Recebimentos*

A união dessas rotas assegura que a métrica de "Recebimento de Caixa" contemple **entradas efetivamente compensadas** nas contas correntes integradas e não apenas faturamentos pendentes.

## Regras de Tratamento e Filtros

Quando o usuário clica no botão **Exportar Excel Sienge**, o fluxo passa pelas seguintes etapas:

1. **Parâmetros Base**: As datas de Início e Fim (`startDate`, `endDate`), assim como a Empresa selecionada (`companyId`) no dashboard, são enviadas ao backend local.
2. **Coleta Bruta**: O backend recolhe os itens compensados dentro da janela especificada.
3. **Filtro de Empresa**: Caso uma empresa específica seja escolhida, os lançamentos (`items`) são severamente filtrados usando o `companyId` atrelado no Sienge.
4. **Filtro Operacional (Inflows)**: A identificação do que é **Receita** (Recebimento) baseia-se na verificação de tags, categorias de caixa e sinal financeiro (amount > 0 ou ausência de tags como "PAGAMENTO" / "SAIDA").
5. **Normalização (Mapping)**: 
   Para gerar o Excel legível, os campos do JSON bruto do Sienge são planificados.
   - `movementId` / `id` -> ID Movimento
   - `settlementDate` / `paymentDate` -> Data do Recebimento
   - `companyId` -> Empresa
   - `amount` / `value` -> Valor Final (R$)
   - `history` / `notes` / `description` -> Histórico (Observações do Sienge)

## Geração do Arquivo
O sistema utiliza a biblioteca `xlsx` do ecossistema Node para transformar a matriz bidimensional resultante em um arquivo consolidado (`Workbook`), salvando a planilha fisicamente neste mesmo diretório (`banco/Financeiro/RecebimentoCaixa`) sem depender do download convencional do navegador.
