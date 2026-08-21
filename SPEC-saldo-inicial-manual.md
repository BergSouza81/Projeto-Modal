# SPEC: Saldo de Hoje - Input Manual por Empresa (Datamine)

## Contexto & Objetivo
Implementar um fluxo conservador para que cada empresa possa informar manualmente o "Saldo de Hoje" através de um input modal ou inline, obedecendo a fórmula:

Saldo Final = Valor Alimentado (input) + Entradas Genesis - Saídas Genesis

A solução deve ser integrada ao frontend React + Vite existente no projeto sem quebrar fluxos anteriores e deve reutilizar o endpoint de atualização do backend (PATCH) conforme disponível.

---

## Regras essenciais
- Não instalar novas dependências.
- Não modificar rotas backend.
- Preservar o comportamento atual do frontend (fallback: modal/form existente).
- Validar e preservar o valor digitado em caso de erro.

---

## Estados e Interações (UI)
- IDLE / READ_ONLY
- EDITING (input visível)
  - Enter: salvar (dispara PATCH)
  - Escape: cancela, restaura valor
  - Blur: comportar-se com cautela (não perder texto)
- SAVING: bloqueia input e evita duplicidade
- SUCCESS: feedback breve e volta para READ_ONLY
- ERROR: exibe mensagem e mantém input

---

## Contrato API (esperado)
- PATCH /api/datamine/company-balance
  payload: { companyId: string, valorAlimentado: number, saldoFinal: number }
  respostas esperadas: 200/204 sucesso, 400/422 validação

Fallback mock endpoint (desenvolvimento local):
- PATCH /api/datamine/empresas/:id/saldo

---

## Seção 10 — Tasks (ordem de implementação)
Task 0: Mapear o projeto e identificar arquivos/locais a modificar (sem escrever código).
Task 1: Criar componente modal isolado (CompanyBalanceModal) conforme spec.
Task 2: Integrar o componente no App sem alterar fluxos existentes (render no App e prop onOpenCompanyBalance para FinancialDashboard).
Task 3: Implementar editor inline em FinancialDashboard no card "F.C. Projetado".
Task 4: Reusar endpoint PATCH para salvar (com tratamento de erros e estados).
Task 5: Atualizar snapshot local/estado pai ao salvar (imutável).
Task 6: Validar build e testes (npm run build, npx tsc).
Task 7: Teste E2E manual com mock backend (ou real se disponível).
Task 8: Documentação curta de mudanças (commit message + SPEC resumo).
Task 9: Revisão e ajustes por feedback do cliente.


---

## Definition of Done (DoD) — cada task deve referenciar o que precisa ser verificado
- Componentes compilam sem erros (npm run build)
- Modal/editor aparece na UI no local esperado
- Enter/Escape funcionam conforme spec
- PATCH disparado com payload correto
- Em caso de sucesso, snapshot pai atualizado e UI reflete alteração
- Em caso de erro, input preservado e mensagem exibida
- Nenhuma dependência nova adicionada



Spec criada para controle de execução e verificação.
