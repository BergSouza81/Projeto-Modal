# Projeto Modal

## Documentação de alterações

Este repositório foi preparado para registrar a implementação do fluxo de saldo por empresa em modal.

### Funcionalidade adicionada

- abertura de modal individual por empresa
- input para o valor alimentado do dia
- cálculo do saldo final com regra de negócio:
  - `saldoFinal = valorAlimentado + entradasGenesis - saidasGenesis`
- botão de confirmação para adicionar ao Datamine
- validação do campo antes de salvar
- tratamento de erro sem fechar o modal e sem perder o valor digitado
- atualização da tabela local após sucesso
- integração preparada para `PATCH` em backend local

### Regras de negócio implementadas

- o valor alimentado deve ser obrigatório
- valores negativos devem ser rejeitados
- se o backend responder `400` ou `422`, o modal permanece aberto com mensagem de erro
- o modal só fecha quando a operação for concluída com sucesso

### Integração com backend local

A chamada foi estruturada para usar o endpoint em localhost:

- `PATCH http://localhost:8000/api/datamine/empresas/:id/saldo`

Payload esperado:

```json
{
  "valorAlimentado": 250.00,
  "saldoFinal": 550.00
}
```

### Fluxo sugerido

1. clicar na empresa
2. abrir o modal de saldo de hoje
3. preencher "Valor Alimentado"
4. revisar o cálculo do saldo final
5. salvar
6. atualizar a linha/empresa na interface
7. manter o modal aberto apenas em caso de falha

### Como executar

```bash
npm install
npm run dev
```

A aplicação usa Vite e fica disponível em `http://localhost:3000`.

### Observações

Este documento registra a implementação do fluxo de modal por empresa e serve como referência para futuras integrações com backend ou para evolução da UX do módulo de Datamine.
