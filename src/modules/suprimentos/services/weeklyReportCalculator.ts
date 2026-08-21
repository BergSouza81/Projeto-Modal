export type WeeklyReportMetrics = {
  startDate: string;
  endDate: string;
  
  // 1. Janelas de suprimentos
  solicitacoesJanela1: number;
  janela1Percent: string;
  solicitacoesJanela2: number;
  janela2Percent: string;
  
  // 2. Compras Emergenciais
  emergenciaisForaJanela1: Array<{obra: string, count: number}>;
  emergenciaisForaJanela2: Array<{obra: string, count: number}>;
  
  // 3. Lead Time de Compras
  leadTimeComprasDias: string;
  
  // 4. Lead Time de Entrega
  leadTimeEntregaDias: string;
  
  // 5. Tempo Médio de Cotação
  tempoMedioCotacaoDias: string;
  
  // 6. Valor do Estoque das Obras
  estoqueObras: Array<{obra: string, valor: number, percentual: number}>;
  
  // 7. Cobertura de Estoque
  coberturaEstoque: Array<{obra: string, coberturaDias: number | null}>;
  
  // 8. Ruptura de Estoque
  rupturaEstoquePercent: string;
  solicitacoesNaoAtendidas: number;
  totalSolicitacoes: number;
};

function parseDateOnly(dateString: string) {
  if (!dateString) return 0;
  return new Date(dateString).getTime();
}

export function calculateWeeklyReportMetrics(
  startDate: string, 
  endDate: string, 
  suprimentosData: any
): WeeklyReportMetrics {
  
  const {
    purchaseRequests = [],
    purchaseOrders = [],
    purchaseOrderItems = [],
    deliverySchedules = [],
    receiptMaterials = [],
    purchaseQuotations = [],
    stockInventories = [],
    stockMovements = [],
    costCenters = []
  } = suprimentosData || {};

  // Filter function for the global period
  const startMs = parseDateOnly(startDate);
  const endMs = parseDateOnly(endDate);
  
  // We add 23:59:59 to end date to include the whole day
  const endMsFull = endMs + (24 * 60 * 60 * 1000) - 1;

  const isWithinPeriod = (dateStr: string) => {
    const ms = parseDateOnly(dateStr);
    return ms >= startMs && ms <= endMsFull;
  };

  const filteredRequests = purchaseRequests.filter((pr: any) => isWithinPeriod(pr.creationDate));
  
  // 1. Janelas de Suprimentos (Dias 01 a 07 e 15 a 21)
  let solicitacoesJanela1 = 0;
  let solicitacoesJanela2 = 0;

  filteredRequests.forEach((pr: any) => {
    if (pr.status === 'CANCELADO') return;
    const d = new Date(pr.creationDate);
    const day = d.getUTCDate();
    
    if (day >= 1 && day <= 7) solicitacoesJanela1++;
    if (day >= 15 && day <= 21) solicitacoesJanela2++;
  });

  // 2. Compras Emergenciais (Fora das janelas: Dias 08 a 14 e 22 a 31)
  const emergMap1: Record<string, number> = {};
  const emergMap2: Record<string, number> = {};

  filteredRequests.forEach((pr: any) => {
    if (pr.emergency || pr.priority === 'ALTA') {
      const d = new Date(pr.creationDate);
      const day = d.getUTCDate();
      
      if (day >= 8 && day <= 14) {
        emergMap1[pr.buildingName] = (emergMap1[pr.buildingName] || 0) + 1;
      }
      if (day >= 22 && day <= 31) {
        emergMap2[pr.buildingName] = (emergMap2[pr.buildingName] || 0) + 1;
      }
    }
  });

  // 3. Lead Time de Compras (Solicitação -> Pedido)
  let sumLeadTimeCompras = 0;
  let countLeadTimeCompras = 0;
  purchaseOrderItems.forEach((poi: any) => {
    const req = purchaseRequests.find((r: any) => r.itemId === poi.purchaseRequestItemId);
    const ord = purchaseOrders.find((o: any) => o.id === poi.purchaseOrderId);
    if (req && ord && req.creationDate && ord.issueDate && isWithinPeriod(req.creationDate)) {
      const diffTime = parseDateOnly(ord.issueDate) - parseDateOnly(req.creationDate);
      if (diffTime >= 0) {
        sumLeadTimeCompras += diffTime;
        countLeadTimeCompras++;
      }
    }
  });
  const avgLeadTimeCompras = countLeadTimeCompras > 0 ? (sumLeadTimeCompras / countLeadTimeCompras / (1000 * 3600 * 24)).toFixed(1) : '0';

  // 4. Lead Time de Entrega (Pedido -> Recebimento)
  let sumLeadTimeEntrega = 0;
  let countLeadTimeEntrega = 0;
  receiptMaterials.forEach((rm: any) => {
    const ord = purchaseOrders.find((o: any) => o.id === rm.purchaseOrderId);
    if (ord && ord.issueDate && rm.receiptDate && isWithinPeriod(rm.receiptDate)) {
      const diffTime = parseDateOnly(rm.receiptDate) - parseDateOnly(ord.issueDate);
      if (diffTime >= 0) {
        sumLeadTimeEntrega += diffTime;
        countLeadTimeEntrega++;
      }
    }
  });
  const avgLeadTimeEntrega = countLeadTimeEntrega > 0 ? (sumLeadTimeEntrega / countLeadTimeEntrega / (1000 * 3600 * 24)).toFixed(1) : '0';

  // 5. Tempo Médio de Cotação
  let sumTempoCotacao = 0;
  let countCotacao = 0;
  purchaseQuotations.forEach((pq: any) => {
    if (pq.openingDate && pq.closingDate && isWithinPeriod(pq.closingDate)) {
      const diffTime = parseDateOnly(pq.closingDate) - parseDateOnly(pq.openingDate);
      if (diffTime >= 0) {
        sumTempoCotacao += diffTime;
        countCotacao++;
      }
    }
  });
  const avgTempoCotacao = countCotacao > 0 ? (sumTempoCotacao / countCotacao / (1000 * 3600 * 24)).toFixed(1) : '0';

  // 6. Valor do Estoque das Obras
  const estoqueObrasMap: Record<number, {nome: string, total: number}> = {};
  let totalEstoqueGeral = 0;
  stockInventories.forEach((si: any) => {
    const cc = costCenters.find((c: any) => c.id === si.costCenterId);
    if (cc) {
      if (!estoqueObrasMap[cc.id]) estoqueObrasMap[cc.id] = { nome: cc.name, total: 0 };
      const val = (si.quantity || 0) * (si.unitCost || 0);
      estoqueObrasMap[cc.id].total += val;
      totalEstoqueGeral += val;
    }
  });
  const estoqueObras = Object.values(estoqueObrasMap).map(ob => ({
    obra: ob.nome,
    valor: ob.total,
    percentual: totalEstoqueGeral > 0 ? (ob.total / totalEstoqueGeral) * 100 : 0
  })).sort((a, b) => b.valor - a.valor);

  // 7. Cobertura de Estoque
  const consumo30Dias: Record<string, number> = {};
  stockMovements.forEach((sm: any) => {
    if (sm.movementType === 'SAIDA') {
      const key = `${sm.costCenterId}-${sm.resourceId}`;
      consumo30Dias[key] = (consumo30Dias[key] || 0) + (sm.quantity || 0);
    }
  });
  
  const estoqueAtual: Record<string, number> = {};
  stockInventories.forEach((si: any) => {
    const key = `${si.costCenterId}-${si.resourceId}`;
    estoqueAtual[key] = (estoqueAtual[key] || 0) + (si.quantity || 0);
  });

  const coberturaMap: Record<number, {nome: string, somaDias: number, count: number}> = {};
  Object.keys(estoqueAtual).forEach(key => {
    const [ccIdStr] = key.split('-');
    const ccId = parseInt(ccIdStr);
    const cc = costCenters.find((c: any) => c.id === ccId);
    if (cc) {
      if (!coberturaMap[ccId]) coberturaMap[ccId] = { nome: cc.name, somaDias: 0, count: 0 };
      
      const estoque = estoqueAtual[key];
      const consumoTotal30d = consumo30Dias[key] || 0;
      const consumoDiario = consumoTotal30d / 30.0;
      
      if (consumoDiario > 0) {
        coberturaMap[ccId].somaDias += (estoque / consumoDiario);
        coberturaMap[ccId].count++;
      }
    }
  });
  
  const coberturaEstoque = Object.values(coberturaMap).map(ob => ({
    obra: ob.nome,
    coberturaDias: ob.count > 0 ? ob.somaDias / ob.count : null
  }));

  // 8. Ruptura de Estoque
  let solicitacoesNaoAtendidas = 0;
  let totalSolicitacoes = filteredRequests.length;
  filteredRequests.forEach((pr: any) => {
    if (pr.status === 'CANCELADO' || pr.attendedQuantity === 0) {
      solicitacoesNaoAtendidas++;
    }
  });
  const rupturaEstoquePercent = totalSolicitacoes > 0 
    ? ((solicitacoesNaoAtendidas / totalSolicitacoes) * 100).toFixed(1) 
    : '0';

  return {
    startDate,
    endDate,
    solicitacoesJanela1,
    janela1Percent: totalSolicitacoes > 0 ? ((solicitacoesJanela1 / totalSolicitacoes) * 100).toFixed(1) : '0',
    solicitacoesJanela2,
    janela2Percent: totalSolicitacoes > 0 ? ((solicitacoesJanela2 / totalSolicitacoes) * 100).toFixed(1) : '0',
    emergenciaisForaJanela1: Object.entries(emergMap1).map(([obra, count]) => ({ obra, count })),
    emergenciaisForaJanela2: Object.entries(emergMap2).map(([obra, count]) => ({ obra, count })),
    leadTimeComprasDias: avgLeadTimeCompras,
    leadTimeEntregaDias: avgLeadTimeEntrega,
    tempoMedioCotacaoDias: avgTempoCotacao,
    estoqueObras,
    coberturaEstoque,
    rupturaEstoquePercent,
    solicitacoesNaoAtendidas,
    totalSolicitacoes
  };
}
