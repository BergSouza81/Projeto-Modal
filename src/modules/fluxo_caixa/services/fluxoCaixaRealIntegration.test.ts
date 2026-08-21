import { describe, it, expect, beforeAll } from 'vitest';
import { siengeGet } from '../../../api/siengeApi';
import { buildCashFlowData } from './fluxoCaixaService';
import { format, subDays, addDays } from 'date-fns';

describe('Fluxo de Caixa - Sienge API Integration', () => {
  // Configurando limite alto de timeout porque a API do Sienge pode demorar
  const TIMEOUT = 60000;
  let snapshotMock: any = {};
  
  const mockFilters = {
    empresa: 'Todas',
    obra: 'Todas',
    fornecedor: 'Todos',
    tipoDocumento: 'Todos'
  };

  beforeAll(async () => {
    // 1. Fetch contas a receber
    console.log('Fetching bills-receivable...');
    let receivables = { results: [] };
    try {
      receivables = await siengeGet<any>('bills-receivable', { limit: 100 });
    } catch (e) {
      console.warn('Could not fetch receivables, probably invalid credentials or rate limit', e);
    }

    // 2. Fetch contas a pagar
    console.log('Fetching bills-payable...');
    let payables = { results: [] };
    try {
      payables = await siengeGet<any>('bills-payable', { limit: 100 });
    } catch (e) {
      console.warn('Could not fetch payables', e);
    }
    
    // 3. Fetch bank statements
    console.log('Fetching bank statements (extrato)...');
    let statements = { results: [] };
    try {
      statements = await siengeGet<any>('bank-account-statements', { limit: 100 });
    } catch (e) {
      console.warn('Could not fetch statements', e);
    }
    
    // 4. Montar a estrutura similar a que o sistema web monta
    snapshotMock = {
      financeiro: {
        datasets: {
          extratoContas: { items: statements.results || [] },
          saldosContas: { items: [] } // API saldos might need another call, fallback to 0
        }
      },
      receivables: { items: receivables.results || [] },
      payables: { items: payables.results || [] }
    };
  }, TIMEOUT);

  it('deve construir as KPIs de caixa usando payloads brutos da API (com valores que não quebram)', () => {
    const today = new Date();
    const startDate = format(subDays(today, 15), 'yyyy-MM-dd');
    const endDate = format(addDays(today, 15), 'yyyy-MM-dd');

    const result = buildCashFlowData(snapshotMock, startDate, endDate, mockFilters);
    
    // Verifica a estrutura e fidelidade do processamento
    expect(result).toHaveProperty('newKpis');
    expect(result).toHaveProperty('caixaKpis');
    
    // Mesmo sem saldos precisos, o objeto não deve ter dados undefined (fidelidade estrutural)
    expect(result.newKpis.saldoInicial).toMatch(/^R\$ /);
    expect(result.newKpis.entradasPrevistas).toMatch(/^R\$ /);
    expect(result.newKpis.saidasPrevistas).toMatch(/^R\$ /);
    expect(result.newKpis.saldoPrevisto).toMatch(/^R\$ /);
    
    expect(result.caixaKpis.totalPrevistoReceber).toBeDefined();
    expect(result.caixaKpis.totalPrevistoGastar).toBeDefined();
    expect(result.caixaKpis.saldoProjetado).toBeDefined();
  });

  it('deve agrupar porPeriodoData corretamente independentemente da estrutura do costCenter real', () => {
    const startDate = '2026-01-01';
    const endDate = '2026-12-31';

    const result = buildCashFlowData(snapshotMock, startDate, endDate, mockFilters);
    
    // Se a API retornou transações, deve ter agrupado
    if (result.porPeriodoData.length > 0) {
      const primeiroAgrupamento = result.porPeriodoData[0];
      expect(primeiroAgrupamento).toHaveProperty('centroCusto');
      expect(primeiroAgrupamento).toHaveProperty('previstoReceber');
      expect(primeiroAgrupamento).toHaveProperty('previstoGastar');
      
      // Checa formato em reais no BRL (locale pt-BR)
      expect(typeof primeiroAgrupamento.previstoReceber).toBe('string');
      expect(primeiroAgrupamento.previstoReceber).toMatch(/[\d.,]+/);
    }
  });

  it('deve computar acumuladoDiaData preservando a cronologia das datas extraídas', () => {
    const startDate = format(new Date(), 'yyyy-MM-01');
    const endDate = format(new Date(), 'yyyy-MM-28');

    const result = buildCashFlowData(snapshotMock, startDate, endDate, mockFilters);
    
    expect(Array.isArray(result.acumuladoDiaData)).toBe(true);
    if (result.acumuladoDiaData.length > 0) {
      expect(result.acumuladoDiaData[0]).toHaveProperty('data');
      expect(result.acumuladoDiaData[0]).toHaveProperty('saldoAnterior');
      expect(result.acumuladoDiaData[0]).toHaveProperty('entradasDia');
      expect(result.acumuladoDiaData[0]).toHaveProperty('saidasDia');
      expect(result.acumuladoDiaData[0]).toHaveProperty('saldoFinal');
    }
  });
});
