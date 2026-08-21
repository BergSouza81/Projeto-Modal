import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const workspaceRoot = process.cwd();
const viteConfigPath = path.resolve(workspaceRoot, 'vite.config.ts');
const syncScriptPath = path.resolve(workspaceRoot, 'scripts', 'modulos', 'sienge', 'sync-sienge.mjs');

describe('Contrato de endpoints Sienge', () => {
  it('deve manter os endpoints do fluxo financeiro local de backup', () => {
    const viteConfig = readFileSync(viteConfigPath, 'utf8');

    const requiredEndpoints = [
      '/purchase-invoices',
      '/accounts-statements',
      '/api/nfpg/data',
      '/api/nfpg/sync',
      '/api/rfaturada/data',
      '/api/rfaturada/sync',
      '/api/custoreal/data',
      '/api/custoreal/sync',
    ];

    for (const endpoint of requiredEndpoints) {
      expect(viteConfig).toContain(endpoint);
    }
  });

  it('deve manter os endpoints Sienge usados no sync completo', () => {
    const syncScript = readFileSync(syncScriptPath, 'utf8');

    const requiredEndpoints = [
      '/customers',
      '/companies',
      '/enterprises',
      '/purchase-orders',
      '/purchase-order-deliveries',
      '/purchase-orders-deliveries',
      '/subsystems/suprimentos/pedidos-compra/entregas',
      '/purchase-orders/${order.id}/items',
      '/checking-accounts',
      '/accounts-balances',
      '/accounts-statements',
      '/subsystems/suprimentos/notas-fiscais-compra',
      '/purchase-invoices',
      '/subsystems/financeiro/contas-a-pagar/parcelas',
      '/accounts-payable/installments',
      '/inventory-balances',
      '/stock-balances',
      '/warehouse-stock-balances',
      '/subsystems/suprimentos/almoxarifado/saldos',
      '/inventory-movements',
      '/stock-movements',
      '/warehouse-movements',
      '/subsystems/suprimentos/almoxarifado/movimentacoes',
      '/employees',
      '/job-positions',
      '/departments',
    ];

    for (const endpoint of requiredEndpoints) {
      expect(syncScript).toContain(endpoint);
    }
  });
});
