import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { WeeklyReportMetrics } from './weeklyReportCalculator';

export function renderWeeklyReportPdf(metrics: WeeklyReportMetrics): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Draw Header
  doc.setFillColor(18, 34, 64);
  doc.rect(0, 0, 210, 40, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório Semanal de Suprimentos', 14, 20);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Período analisado: ${metrics.startDate.split('-').reverse().join('/')} a ${metrics.endDate.split('-').reverse().join('/')}`, 14, 30);

  let startY = 50;

  const checkPageBreak = (neededHeight: number) => {
    if (startY + neededHeight > 270) {
      doc.addPage();
      startY = 20;
    }
  };

  const addCategory = (title: string, data: [string, string | number][]) => {
    checkPageBreak(30 + data.length * 8);
    autoTable(doc, {
      startY,
      head: [[title, 'Valor']],
      body: data,
      theme: 'grid',
      headStyles: { fillColor: [40, 44, 52], textColor: [255, 255, 255], fontStyle: 'bold' },
      bodyStyles: { textColor: [50, 50, 50] },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      columnStyles: { 
        0: { cellWidth: 120 },
        1: { cellWidth: 60, halign: 'right' }
      },
      margin: { left: 15, right: 15 }
    });
    startY = (doc as any).lastAutoTable.finalY + 10;
  };

  addCategory('1. Janelas de Suprimentos (Solicitações)', [
    ['1ª Janela (Dias 01 a 07)', `${metrics.solicitacoesJanela1} (${metrics.janela1Percent}%)`],
    ['2ª Janela (Dias 15 a 21)', `${metrics.solicitacoesJanela2} (${metrics.janela2Percent}%)`],
    ['Total de solicitações', metrics.totalSolicitacoes],
  ]);

  addCategory('2. Índice de Compras Emergenciais (Fora de Janela)', [
    ['Período Dias 08 a 14', metrics.emergenciaisForaJanela1.reduce((sum, item) => sum + item.count, 0)],
    ...metrics.emergenciaisForaJanela1.map(e => [` - ${e.obra}`, e.count] as [string, number]),
    ['Período Dias 22 a 31', metrics.emergenciaisForaJanela2.reduce((sum, item) => sum + item.count, 0)],
    ...metrics.emergenciaisForaJanela2.map(e => [` - ${e.obra}`, e.count] as [string, number]),
  ]);

  addCategory('3. Indicadores de Lead Time & Cotação', [
    ['Lead Time de Compras (Solicitação -> Pedido)', `${metrics.leadTimeComprasDias} dias`],
    ['Lead Time de Entrega (Pedido -> Recebimento)', `${metrics.leadTimeEntregaDias} dias`],
    ['Tempo Médio de Cotação', `${metrics.tempoMedioCotacaoDias} dias`],
  ]);

  if (metrics.estoqueObras.length > 0) {
    checkPageBreak(50);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(18, 34, 64);
    doc.text('4. Valor do Estoque das Obras', 15, startY + 5);
    startY += 12;

    const estoqueData = metrics.estoqueObras.map(item => [
      item.obra,
      `R$ ${item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `${item.percentual.toFixed(1)}%`
    ]);

    autoTable(doc, {
      startY,
      head: [['Centro de Custo', 'Valor em Estoque', 'Representatividade (%)']],
      body: estoqueData,
      theme: 'grid',
      headStyles: { fillColor: [40, 44, 52], textColor: [255, 255, 255], fontStyle: 'bold' },
      bodyStyles: { textColor: [50, 50, 50] },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      margin: { left: 15, right: 15 }
    });
    startY = (doc as any).lastAutoTable.finalY + 10;
  }

  if (metrics.coberturaEstoque.length > 0) {
    checkPageBreak(50);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(18, 34, 64);
    doc.text('5. Cobertura de Estoque', 15, startY + 5);
    startY += 12;

    const coberturaData = metrics.coberturaEstoque.map(item => [
      item.obra,
      item.coberturaDias !== null ? `${item.coberturaDias.toFixed(1)} dias` : 'Sem consumo recente (Ilimitado)'
    ]);

    autoTable(doc, {
      startY,
      head: [['Centro de Custo', 'Cobertura Estimada']],
      body: coberturaData,
      theme: 'grid',
      headStyles: { fillColor: [40, 44, 52], textColor: [255, 255, 255], fontStyle: 'bold' },
      bodyStyles: { textColor: [50, 50, 50] },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      margin: { left: 15, right: 15 }
    });
    startY = (doc as any).lastAutoTable.finalY + 10;
  }

  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Gerado via Centro de Inteligência - Potencial Dinâmica | Página ${i} de ${pageCount}`, 105, 290, { align: 'center' });
  }

  doc.save('Relatorio_Semanal_Suprimentos_Avancado.pdf');
}
