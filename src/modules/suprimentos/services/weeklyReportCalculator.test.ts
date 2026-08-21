import { describe, it, expect } from 'vitest';
import { calculateWeeklyReportMetrics } from './weeklyReportCalculator';

describe('Weekly Report Calculator (Suprimentos)', () => {
  const startDate = '2026-07-01';
  const endDate = '2026-07-31';

  it('should calculate correct metrics for suprimentos KPIs', () => {
    const suprimentosData = {
      purchaseRequests: [
        { creationDate: '2026-07-05', status: 'ATENDIDO' }, // janela 1
        { creationDate: '2026-07-16', status: 'ATENDIDO' }, // janela 2
        { creationDate: '2026-07-10', emergency: true, buildingName: 'Obra A' }, // emergencial fora
        { creationDate: '2026-07-11', status: 'CANCELADO' } // ruptura
      ],
      purchaseOrders: [
        { id: 1, issueDate: '2026-07-07' },
        { id: 2, issueDate: '2026-07-18' }
      ],
      purchaseOrderItems: [
        { purchaseOrderId: 1, purchaseRequestItemId: 10 }
      ],
      deliverySchedules: [],
      receiptMaterials: [
        { purchaseOrderId: 1, receiptDate: '2026-07-10' }
      ],
      purchaseQuotations: [
        { openingDate: '2026-07-01', closingDate: '2026-07-05' }
      ],
      stockInventories: [
        { costCenterId: 1, resourceId: 1, quantity: 100, unitCost: 10 }
      ],
      stockMovements: [
        { costCenterId: 1, resourceId: 1, movementType: 'SAIDA', quantity: 30 }
      ],
      costCenters: [
        { id: 1, name: 'Obra A' }
      ]
    };

    const metrics = calculateWeeklyReportMetrics(startDate, endDate, suprimentosData);

    expect(metrics.startDate).toBe(startDate);
    expect(metrics.solicitacoesJanela1).toBe(1); // 05/07
    expect(metrics.solicitacoesJanela2).toBe(1); // 16/07
    expect(metrics.emergenciaisForaJanela1.length).toBe(1);
    expect(metrics.emergenciaisForaJanela1[0].obra).toBe('Obra A');
    
    // Tempo de cotação (05/07 - 01/07 = 4 dias)
    expect(metrics.tempoMedioCotacaoDias).toBe('4.0');
    
    // Valor do estoque
    expect(metrics.estoqueObras.length).toBe(1);
    expect(metrics.estoqueObras[0].valor).toBe(1000); // 100 * 10
    expect(metrics.estoqueObras[0].percentual).toBe(100);
    
    // Cobertura: estoque(100) / (30 / 30 = 1 dia) = 100 dias
    expect(metrics.coberturaEstoque.length).toBe(1);
    expect(metrics.coberturaEstoque[0].coberturaDias).toBe(100);
    
    // Ruptura: 1 cancelado / 4 total = 25%
    expect(metrics.rupturaEstoquePercent).toBe('25.0');
    expect(metrics.solicitacoesNaoAtendidas).toBe(1);
    expect(metrics.totalSolicitacoes).toBe(4);
  });
});
