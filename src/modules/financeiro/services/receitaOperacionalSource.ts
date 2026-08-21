export const RECEITA_OPERACIONAL_SIENGE_PAGE = '#/common/page/4803';
export const RECEITA_OPERACIONAL_SIENGE_TITLE = 'Relatório de Contas a Receber';
export const RECEITA_OPERACIONAL_SIENGE_ENDPOINT = '/sienge/CRC/findContasReceber.do';
export const RECEITA_OPERACIONAL_SIENGE_FILTER = 'selectionType=I / originsIds=CR';
export const RECEITA_OPERACIONAL_DOWNLOAD_API = '/api/rfaturada/data';
export const RECEITA_OPERACIONAL_SYNC_API = '/api/rfaturada/sync';

export const RECEBIMENTO_CAIXA_SIENGE_TITLE = 'Extrato / Movimentações Bancárias';
export const RECEBIMENTO_CAIXA_SIENGE_ENDPOINT = '/accounts-statements';
export const RECEBIMENTO_CAIXA_DOWNLOAD_API = '/api/recebimento/data';
export const RECEBIMENTO_CAIXA_SYNC_API = '/api/recebimento/sync';

export function buildReceitaOperacionalSourceSummary() {
  return `${RECEITA_OPERACIONAL_SIENGE_TITLE} (${RECEITA_OPERACIONAL_SIENGE_PAGE}) -> ${RECEITA_OPERACIONAL_SIENGE_ENDPOINT} -> ${RECEITA_OPERACIONAL_SIENGE_FILTER} -> ${RECEITA_OPERACIONAL_DOWNLOAD_API}`;
}

export function buildRecebimentoCaixaSourceSummary() {
  return `${RECEBIMENTO_CAIXA_SIENGE_TITLE} -> ${RECEBIMENTO_CAIXA_SIENGE_ENDPOINT} -> ${RECEBIMENTO_CAIXA_DOWNLOAD_API}`;
}