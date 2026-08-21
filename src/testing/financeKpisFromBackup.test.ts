import { describe, expect, it } from 'vitest';
import {
  buildDashboardDataFromSnapshot,
  buildFinanceResults,
  buildIndicadoresFinanceiros,
  SiengeBancoSnapshot,
} from '../bancoData';

const filters = {
  obra: 'Todas',
  periodo: 'Este Mês',
  cliente: 'Todos',
  empresa: 'Todas',
  responsavel: 'Todos',
};

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildBaseSnapshot(): SiengeBancoSnapshot {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  return {
    obras: {
      items: [
        {
          id: 1,
          name: 'Obra A',
          companyName: 'Cliente A',
          creationDate: iso(start),
          modificationDate: iso(end),
          createdBy: 'GESTOR',
          modifiedBy: 'GESTOR',
        },
      ],
    },
    clientes: { items: [{ id: 10, name: 'Cliente A' }] },
    empresas: { items: [{ id: 20, name: 'Empresa A' }] },
    compras: { items: [] },
    financeiro: {
      periodoFiltro: {
        startDate: iso(start),
        endDate: iso(end),
      },
      datasets: {
        contasCorrentes: { items: [] },
        saldosContas: { items: [] },
        extratoContas: { items: [] },
        notasFiscaisCompra: { items: [] },
        contasPagarParcelas: { items: [] },
        movimentacoesCaixaBancos: { items: [] },
        custoReal: { items: [] },
      },
    },
    usuarios: { items: [] },
    insumos: { items: [] },
  };
}

describe('buildDashboardDataFromSnapshot - KPIs financeiros com backup Sienge', () => {
  it('deve calcular KPIs financeiros usando datasets de backup (NFpg, Rfaturada e CustoReal)', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 10);
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    base.financeiro.datasets!.notasFiscaisCompra = {
      items: [{ buildingId: 1, issueDate: iso(currentMonth), totalAmount: 2_000_000 }],
    };

    base.financeiro.datasets!.contasPagarParcelas = {
      items: [
        {
          buildingId: 1,
          documentType: 'NF',
          paymentDate: iso(nextDay),
          paidAmount: 3_000_000,
          totalAmount: 3_000_000,
          status: 'PAID',
        },
        {
          buildingId: 1,
          documentType: 'NF',
          paymentDate: iso(prevMonth),
          paidAmount: 1_500_000,
          totalAmount: 1_500_000,
          status: 'PAID',
        },
        {
          buildingId: 1,
          dueDate: iso(nextDay),
          status: 'ABERTO',
          totalAmount: 2_000_000,
          paidAmount: 0,
        },
      ],
    };

    base.financeiro.datasets!.movimentacoesCaixaBancos = {
      items: [
        { issueDate: iso(currentMonth), date: iso(nextDay), documentNumber: 'NF-1001', type: 'Income', value: 2_500_000 },
        { issueDate: iso(prevMonth), date: iso(prevMonth), documentNumber: 'NF-0950', type: 'Income', value: 1_250_000 },
        { date: iso(currentMonth), type: 'Expense', value: 500_000 },
      ],
    };

    base.financeiro.datasets!.extratoContas = {
      items: [
        { id: 1, date: iso(currentMonth), type: 'Income', value: 5_000_000, description: 'Receita principal' },
        { id: 2, date: iso(currentMonth), type: 'Expense', value: 1_500_000, description: 'Saída operacional' },
      ],
    };

    base.financeiro.datasets!.contasCorrentes = {
      items: [
        { companyId: 1, accountNumber: '123' },
        { companyId: 2, accountNumber: '456' },
      ],
    };

    base.compras.items = [
      {
        id: 201,
        buildingId: 1,
        date: iso(currentMonth),
        totalAmount: 800_000,
        status: 'PENDING',
        authorized: true,
      },
      {
        id: 202,
        buildingId: 1,
        date: iso(currentMonth),
        totalAmount: 400_000,
        status: 'PENDING',
        authorized: false,
        deliveryLate: true,
      },
    ];

    base.financeiro.datasets!.custoReal = {
      items: [
        {
          costCenterId: 1,
          eventDate: iso(currentMonth),
          eventAmount: 1_800_000,
          eventType: 'CONSUMO_ESTOQUE',
          category: 'CONSUMO_ESTOQUE',
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters);
    const { kpis } = result;

    expect(kpis.receitaContratada).toBe(2.5);
    expect(kpis.receitaContratadaVsMesAnterior).toBe(100);
    expect(kpis.receitaFaturada).toBe(5);
    expect(kpis.custoPrevisto).toBe(2);
    expect(kpis.custoReal).toBe(1.8);
    expect(kpis.margemReal).toBe(28);
    expect(kpis.fluxoCaixaReal).toBe(3.5);
    expect(kpis.fluxoCaixaProjetado).toBe(0.5);
    expect(kpis.desvioOrcamentario).toBe(600);

    expect(result.financeResults).toHaveLength(3);
    expect(result.financeResults[0]).toMatchObject({
      descricao: 'Receitas realizadas (extrato, últ. 3 meses)',
      previsto: 5_000_000,
      realizado: 5_000_000,
      desvio: 0,
      percentualDesvio: 0,
    });
    expect(result.financeResults[1]).toMatchObject({
      descricao: 'Saídas realizadas x parcelas previstas (3 meses)',
      previsto: 2_000_000,
      realizado: 1_500_000,
      desvio: -500_000,
      percentualDesvio: -25,
    });
    expect(result.financeResults[2]).toMatchObject({
      descricao: 'Margem real x prevista (%)',
      previsto: 60,
      realizado: 70,
      desvio: 10,
      percentualDesvio: 10,
    });

    expect(result.fluxoCaixaMensal).toHaveLength(1);
    expect(result.fluxoCaixaMensal[0]).toMatchObject({ mes: expect.any(String) });

    expect(result.fluxoCaixaDetalhado).toHaveLength(1);
    expect(result.fluxoCaixaDetalhado[0]).toMatchObject({ mes: expect.any(String) });

    expect(result.indicadoresFinanceiros).toHaveLength(6);
    expect(result.indicadoresFinanceiros.map(ind => ind.name)).toEqual([
      'Contas correntes integradas',
      'Empresas com contas bancárias',
      'Margem operacional real (%)',
      'Pedidos autorizados (%)',
      'Consumo de estoque validado (reg.)',
      'Consumo descartado sem vínculo (reg.)',
    ]);
    expect(result.indicadoresFinanceiros[0].value).toBe(2);
    expect(result.indicadoresFinanceiros[1].value).toBe(2);
    expect(result.indicadoresFinanceiros[2].value).toBe(70);
    expect(result.indicadoresFinanceiros[3].value).toBe(50);
    expect(result.indicadoresFinanceiros[4].value).toBe(1);
    expect(result.indicadoresFinanceiros[5].value).toBe(0);

    expect(result.ultimasMovimentacoes).toHaveLength(2);
    expect(result.ultimasMovimentacoes[0]).toMatchObject({ id: '1', descricao: 'Receita principal', valor: 5_000_000, tipo: 'entrada' });
  });

  it('deve priorizar o filtro de periodo da UI na receita contratada', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 10);
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);

    base.financeiro.datasets!.contasReceberOperacional = {
      items: [
        {
          buildingId: 1,
          issueDate: iso(currentMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-2000',
          type: 'Income',
          value: 2_000_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
        {
          buildingId: 1,
          issueDate: iso(prevMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-1500',
          type: 'Income',
          value: 1_500_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
      ],
    };

    base.financeiro.datasets!.contasPagarParcelas = {
      items: [
        {
          buildingId: 1,
          documentType: 'NF',
          paymentDate: iso(currentMonth),
          paidAmount: 2_000_000,
          totalAmount: 2_000_000,
          status: 'PAID',
        },
        {
          buildingId: 1,
          documentType: 'NF',
          paymentDate: iso(prevMonth),
          paidAmount: 1_500_000,
          totalAmount: 1_500_000,
          status: 'PAID',
        },
      ],
    };

    base.financeiro.periodoFiltro = {
      startDate: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
      endDate: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };

    const currentMonthResult = buildDashboardDataFromSnapshot(base, {
      obra: 'Todas',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos',
    });

    base.financeiro.periodoFiltro = {
      startDate: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      endDate: iso(new Date(now.getFullYear(), now.getMonth(), 0)),
    };

    const lastQuarterResult = buildDashboardDataFromSnapshot(base, {
      obra: 'Todas',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos',
    });

    expect(currentMonthResult.kpis.receitaContratada).toBe(2);
    expect(lastQuarterResult.kpis.receitaContratada).toBe(2);
    expect(lastQuarterResult.kpis.receitaContratada).toBe(currentMonthResult.kpis.receitaContratada);
  });

  it('deve recalcular resultados e indicadores financeiros conforme date range informado', () => {
    const base = buildBaseSnapshot();

    base.compras.items = [
      {
        id: 1,
        buildingId: 1,
        date: '2026-06-12',
        totalAmount: 100_000,
        status: 'PENDING',
        authorized: true,
      },
      {
        id: 2,
        buildingId: 1,
        date: '2026-07-12',
        totalAmount: 100_000,
        status: 'PENDING',
        authorized: false,
      },
    ];

    base.financeiro.datasets!.extratoContas = {
      items: [
        { id: 1, date: '2026-06-12', type: 'Income', value: 2_000_000 },
        { id: 2, date: '2026-06-13', type: 'Expense', value: 500_000 },
        { id: 3, date: '2026-07-12', type: 'Income', value: 4_000_000 },
        { id: 4, date: '2026-07-13', type: 'Expense', value: 1_000_000 },
      ],
    };

    base.financeiro.datasets!.contasPagarParcelas = {
      items: [
        { dueDate: '2026-06-20', status: 'ABERTO', totalAmount: 700_000, paidAmount: 0 },
        { dueDate: '2026-07-20', status: 'ABERTO', totalAmount: 900_000, paidAmount: 0 },
      ],
    };

    base.financeiro.datasets!.custoReal = {
      items: [
        { eventDate: '2026-06-12', eventAmount: 1000, eventType: 'CONSUMO_ESTOQUE', category: 'CONSUMO_ESTOQUE', costCenterId: 1 },
        { eventDate: '2026-07-12', eventAmount: 1000, eventType: 'CONSUMO_ESTOQUE', category: 'CONSUMO_ESTOQUE', costCenterId: 1 },
      ],
    };

    const juneRange = { startDate: '2026-06-01', endDate: '2026-06-30' };
    const julyRange = { startDate: '2026-07-01', endDate: '2026-07-31' };

    const juneResults = buildFinanceResults(base, juneRange);
    const julyResults = buildFinanceResults(base, julyRange);
    const juneIndicators = buildIndicadoresFinanceiros(base, juneRange);
    const julyIndicators = buildIndicadoresFinanceiros(base, julyRange);

    expect(juneResults[0].realizado).toBe(2_000_000);
    expect(julyResults[0].realizado).toBe(4_000_000);
    expect(juneResults[1].previsto).toBe(700_000);
    expect(julyResults[1].previsto).toBe(900_000);

    expect(juneIndicators[2].value).toBe(75);
    expect(julyIndicators[2].value).toBe(75);
    expect(juneIndicators[3].value).toBe(100);
    expect(julyIndicators[3].value).toBe(0);
  });

  it('deve recalcular kpis do dashboard quando recebe date range explícito', () => {
    const base = buildBaseSnapshot();

    base.financeiro.datasets!.movimentacoesCaixaBancos = {
      items: [
        { buildingId: 1, issueDate: '2026-06-12', date: '2026-06-12', documentNumber: 'NF-0601', type: 'Income', value: 1_000_000 },
        { buildingId: 1, issueDate: '2026-07-12', date: '2026-07-12', documentNumber: 'NF-0701', type: 'Income', value: 3_000_000 },
      ],
    };

    const juneResult = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-06-01',
      endDate: '2026-06-30',
    });

    const julyResult = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    });

    expect(juneResult.kpis.receitaContratada).toBe(1);
    expect(julyResult.kpis.receitaContratada).toBe(3);
  });

  it('deve recalcular totalCompradoMes pelo intervalo explícito selecionado', () => {
    const base = buildBaseSnapshot();

    base.compras.items = [
      { id: 1, buildingId: 1, date: '2026-06-10', totalAmount: 200_000, status: 'PENDING', authorized: true },
      { id: 2, buildingId: 1, date: '2026-07-10', totalAmount: 900_000, status: 'PENDING', authorized: true },
    ];

    const juneResult = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-06-01',
      endDate: '2026-06-30',
    });

    const julyResult = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    });

    expect(juneResult.kpis.totalCompradoMes).toBe(0.2);
    expect(julyResult.kpis.totalCompradoMes).toBe(0.9);
  });

  it('deve priorizar provisões de contas a receber no FC Projetado quando disponíveis', () => {
    const base = buildBaseSnapshot();

    base.financeiro.datasets!.contasReceberParcelas = {
      items: [
        { dueDate: '2026-07-10', expectedAmount: 4_000_000 },
        { dueDate: '2026-07-20', expectedAmount: 1_000_000 },
      ],
    };

    base.financeiro.datasets!.contasPagarParcelas = {
      items: [
        { dueDate: '2026-07-15', status: 'ABERTO', totalAmount: 2_500_000, paidAmount: 0 },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    }, 'month');

    expect(result.kpis.fluxoCaixaProjetado).toBe(2.5);
    expect(result.kpis.provisaoRecebimentos).toBe(5);
    expect(result.kpis.provisaoPagamentos).toBe(2.5);
  });

  it('deve preencher rastreio de desvio com documentos alterados de medição', () => {
    const base = buildBaseSnapshot();

    base.financeiro.datasets!.contasReceberParcelas = {
      items: [
        {
          dueDate: '2026-07-10',
          expectedAmount: 1_000_000,
          documentNumber: 'MED-1001',
          createdAt: '2026-07-01T10:00:00.000Z',
          modifiedAt: '2026-07-05T12:00:00.000Z',
        },
        {
          dueDate: '2026-07-11',
          expectedAmount: 500_000,
          documentNumber: 'MED-1002',
          createdAt: '2026-07-01T10:00:00.000Z',
          modifiedAt: '2026-07-01T10:00:00.000Z',
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters, {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
    }, 'month');

    expect(result.kpis.desvioRastreioQuantidade).toBe(1);
    expect(result.kpis.desvioRastreioResumo).toContain('1 documento(s)');
  });

  it('deve retornar custo real zero quando nao houver consumo de estoque validado', () => {
    const base = buildBaseSnapshot();
    const currentMonth = new Date();

    base.compras.items = [
      {
        id: 101,
        buildingId: 1,
        date: iso(currentMonth),
        totalAmount: 4_000_000,
        status: 'PENDING',
        authorized: true,
      },
    ];

    base.financeiro.datasets!.notasFiscaisCompra = {
      items: [{ buildingId: 1, issueDate: iso(currentMonth), totalAmount: 4_000_000 }],
    };

    base.financeiro.datasets!.contasPagarParcelas = { items: [] };
    base.financeiro.datasets!.movimentacoesCaixaBancos = {
      items: [{ date: iso(currentMonth), type: 'Income', value: 4_000_000 }],
    };
    base.financeiro.datasets!.extratoContas = {
      items: [{ date: iso(currentMonth), type: 'Income', value: 4_000_000 }],
    };
    base.financeiro.datasets!.custoReal = { items: [] };

    const result = buildDashboardDataFromSnapshot(base, filters);
    expect(result.kpis.custoReal).toBe(0);
  });

  it('deve considerar apenas consumo de estoque vinculado a obra selecionada', () => {
    const base = buildBaseSnapshot();
    const now = new Date();

    base.financeiro.datasets!.custoReal = {
      items: [
        {
          eventDate: iso(now),
          eventAmount: 7000,
          description: 'Origem 28 - Destino 1',
          raw: {
            statementType: 'Transf. de Estoque - saída',
            statementTypeNotes: 'Transferência de Estoque',
          },
        },
        {
          eventDate: iso(now),
          eventAmount: 5000,
          description: 'Origem 28 - Destino 999',
          raw: {
            statementType: 'Transf. de Estoque - saída',
            statementTypeNotes: 'Transferência de Estoque',
          },
        },
        {
          eventDate: iso(now),
          eventAmount: 4000,
          costCenterId: 1,
          raw: {
            statementType: 'Despesa financeira',
            statementTypeNotes: 'Pagamento',
          },
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, {
      obra: 'Obra A',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos',
    });

    expect(result.kpis.custoReal).toBe(0.01);
  });

  it('deve calcular receitas operacionais por emissao e recebimento por data de caixa', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const issueDate = new Date(now.getFullYear(), now.getMonth(), 20);
    const cashReceiptDate = new Date(now.getFullYear(), now.getMonth() + 1, 20);

    base.financeiro.datasets!.movimentacoesCaixaBancos = {
      items: [
        {
          buildingId: 1,
          issueDate: iso(issueDate),
          date: iso(cashReceiptDate),
          documentNumber: 'NF-2026-001',
          type: 'Income',
          value: 1_000_000,
        },
      ],
    };

    base.financeiro.datasets!.extratoContas = {
      items: [
        {
          id: 77,
          date: iso(cashReceiptDate),
          type: 'Income',
          value: 1_000_000,
          description: 'Recebimento em caixa no mes seguinte',
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters);

    expect(result.kpis.receitaContratada).toBe(1);
    expect(result.kpis.receitaFaturada).toBe(0);
  });

  it('deve ignorar recebimentos sem identificação de NF na receita operacional', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const issueDate = new Date(now.getFullYear(), now.getMonth(), 20);

    base.financeiro.datasets!.movimentacoesCaixaBancos = {
      items: [
        {
          buildingId: 1,
          issueDate: iso(issueDate),
          date: iso(issueDate),
          type: 'Income',
          description: 'Recebimento sem documento fiscal',
          value: 1_000_000,
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters);

    expect(result.kpis.receitaContratada).toBe(0);
  });

  it('deve manter comparativo mesmo com base baixa no mês anterior', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 10);
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);

    base.financeiro.datasets!.contasReceberOperacional = {
      items: [
        {
          buildingId: 1,
          issueDate: iso(currentMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-0720',
          type: 'Income',
          value: 720_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
        {
          buildingId: 1,
          issueDate: iso(prevMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-0050',
          type: 'Income',
          value: 50_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters);
    expect(result.kpis.receitaContratada).toBe(0.72);
    expect(result.kpis.receitaContratadaVsMesAnterior).toBe(500);
  });

  it('deve limitar outlier de comparativo para manter leitura confiavel', () => {
    const base = buildBaseSnapshot();
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 10);
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);

    base.financeiro.datasets!.contasReceberOperacional = {
      items: [
        {
          buildingId: 1,
          issueDate: iso(currentMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-9000',
          type: 'Income',
          value: 9_000_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
        {
          buildingId: 1,
          issueDate: iso(prevMonth),
          documentId: 'NFSE',
          documentNumber: 'NFSE-1000',
          type: 'Income',
          value: 1_000_000,
          selectionType: 'I',
          originsIds: 'CR',
        },
      ],
    };

    const result = buildDashboardDataFromSnapshot(base, filters);
    expect(result.kpis.receitaContratadaVsMesAnterior).toBe(500);
  });
});
