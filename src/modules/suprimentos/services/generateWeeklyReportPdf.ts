import { calculateWeeklyReportMetrics } from './weeklyReportCalculator';
import { renderWeeklyReportPdf } from './weeklyReportPdfRenderer';

export async function generateWeeklyReportPdf(startDate: string, endDate: string) {
  let suprimentosData = null;
  try {
    const res = await fetch('/banco/backup/Suprimentos/suprimentos-dados.json');
    if (res.ok) {
      suprimentosData = await res.json();
    } else {
      throw new Error('Falha ao carregar suprimentos-dados.json');
    }
  } catch (e) {
    console.error('Failed to fetch suprimentos mock data', e);
    alert('Erro: não foi possível carregar os dados de suprimentos. Certifique-se de que o backup foi gerado.');
    return;
  }

  // 1. Calculate Metrics (Pure)
  const metrics = calculateWeeklyReportMetrics(
    startDate,
    endDate,
    suprimentosData
  );

  // 2. Render PDF (Side Effect)
  renderWeeklyReportPdf(metrics);
}
