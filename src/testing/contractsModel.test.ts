import { describe, expect, it } from 'vitest';
import { buildContractsInsights, getProjectRiskScore } from '../modules/contratos/kpis/contractsModel';
import type { Project5DDetails } from '../types';

function createProject(overrides: Partial<Project5DDetails> = {}): Project5DDetails {
  return {
    id: '1',
    name: 'Contrato A',
    cliente: 'PREFEITURA MUNICIPAL DE PARAIPABA',
    tipo: 'Obra Pública',
    contrato: 'Nº 012/2026',
    valorContratado: 10000000,
    prazoContratual: '01/01/2026 a 01/12/2026',
    gerenteObra: 'Eng. A',
    descricaoEscopo: 'Escopo',
    quantitativos: [],
    cronograma: [
      { etapa: 'Serviços Iniciais', concluido: 80, color: 'bg-emerald-500' },
      { etapa: 'Fundação', concluido: 70, color: 'bg-emerald-500' },
      { etapa: 'Estrutura', concluido: 60, color: 'bg-amber-500' },
    ],
    datas: {
      terminoPrevisto: '01/12/2026',
      terminoReprogramado: '15/12/2026',
      atrasoDias: 12,
    },
    custosEtapa: [
      { etapa: 'Serviços Iniciais', previsto: 1000000, realizado: 950000, desvio: -50000, percentualDesvio: -5 },
      { etapa: 'Fundação', previsto: 2000000, realizado: 2100000, desvio: 100000, percentualDesvio: 5 },
      { etapa: 'Estrutura', previsto: 3000000, realizado: 2800000, desvio: -200000, percentualDesvio: -6.7 },
    ],
    ...overrides,
  };
}

describe('buildContractsInsights', () => {
  it('calcula resumo executivo, UF e alerta da carteira', () => {
    const projects = [
      createProject(),
      createProject({
        id: '2',
        name: 'Contrato B',
        cliente: 'SOL EMPREENDIMENTOS',
        contrato: 'Nº 025/2026',
        valorContratado: 5000000,
        datas: {
          terminoPrevisto: '01/10/2026',
          terminoReprogramado: '10/10/2026',
          atrasoDias: 0,
        },
      }),
    ];

    const customers = [
      { name: 'PREFEITURA MUNICIPAL DE PARAIPABA', state: 'CE' },
      { name: 'SOL EMPREENDIMENTOS', addresses: [{ state: 'SP' }] },
    ];

    const insights = buildContractsInsights(projects, customers, [
      { mes: 'Jan', total: 1000000 },
      { mes: 'Fev', total: 1250000 },
      { mes: 'Mar', total: 1500000 },
    ], projects[0]);

    expect(insights.blocos.receitaContratadaTotal).toBe(15000000);
    expect(insights.blocos.backlog).toBeGreaterThan(0);
    expect(insights.risco.concentracaoTop3Orgaos).toHaveLength(2);
    expect(insights.performance.receitaPorUf.map(item => item.uf)).toContain('CE');
    expect(insights.performance.receitaPorUf.map(item => item.uf)).toContain('SP');
    expect(insights.estrategia.scoreMedioCarteira).toBeGreaterThan(0);
    expect(insights.detalheSelecionado.numeroContrato).toBe('Nº 012/2026');
    expect(insights.alertas.length).toBeGreaterThan(0);
  });

  it('mantém o score de risco determinístico para o contrato selecionado', () => {
    const project = createProject();
    expect(getProjectRiskScore(project)).toBeGreaterThan(0);
    expect(getProjectRiskScore(project)).toBeLessThanOrEqual(100);
  });
});
