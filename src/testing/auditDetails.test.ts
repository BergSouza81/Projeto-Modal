import { describe, expect, it } from 'vitest';
import {
  buildCustoRealAuditDescription,
  buildCustoRealAuditDetails,
  buildLoadAuditDetails,
  buildNfpgAuditDescription,
  buildNfpgAuditDetails,
  buildRfaturadaAuditDescription,
  buildRfaturadaAuditDetails,
} from '../modules/financeiro/services/auditDetails';

describe('auditDetails builders', () => {
  it('deve gerar detalhes discriminados para NFpg', () => {
    const details = buildNfpgAuditDetails([
      {
        number: 'NF-001',
        billId: 55,
        issueDate: '2026-07-10',
        itemsTotalAmount: 1250.5,
        documentId: 'NFE',
        supplierId: 998,
      },
    ]);

    expect(details.some(d => d.label === 'Transações (NF)' && d.value === '1')).toBe(true);
    expect(details.some(d => d.label === 'Última NF' && d.value === 'NF-001')).toBe(true);
  });

  it('deve gerar detalhes discriminados para Rfaturada', () => {
    const details = buildRfaturadaAuditDetails([
      {
        id: 100,
        documentNumber: 'TRX-1',
        date: '2026-07-10',
        type: 'Income',
        value: 3000,
        description: 'Recebimento teste',
        clientName: 'Cliente Alfa',
      },
    ]);

    expect(details.some(d => d.label === 'Transações bancárias' && d.value === '1')).toBe(true);
    expect(details.some(d => d.label === 'Última transação' && d.value === 'TRX-1')).toBe(true);
    expect(details.some(d => d.label === 'Cliente' && d.value === 'Cliente Alfa')).toBe(true);
  });

  it('deve gerar descricao narrativa no formato de carga', () => {
    const nfpgDesc = buildNfpgAuditDescription([
      {
        issueDate: '2026-07-10T12:45:30.000Z',
        itemsTotalAmount: 2500,
        clientName: 'Cliente Narrativa',
        obraId: 101,
        materialDescription: 'Cimento CP2',
      },
    ]);

    const rfDesc = buildRfaturadaAuditDescription([
      {
        date: '2026-07-10T13:10:00.000Z',
        value: 1900,
        customerName: 'Cliente Receita',
        projectId: 'OB-202',
      },
    ]);

    const crDesc = buildCustoRealAuditDescription([
      {
        eventDate: '2026-07-10T14:30:00.000Z',
        eventAmount: 780,
        nomeCliente: 'Cliente Custo',
        workId: '77',
        itemDescription: 'Aço CA-50',
      },
    ]);

    expect(nfpgDesc).toContain('Carga 10/07/2026 Notafiscal paga');
    expect(nfpgDesc).toContain('Cliente: Cliente Narrativa');
    expect(nfpgDesc).toContain('ID obra: 101');
    expect(nfpgDesc).toContain('Material: Cimento CP2');

    expect(rfDesc).toContain('Carga 10/07/2026 Receita faturada');
    expect(rfDesc).toContain('Cliente: Cliente Receita');

    expect(crDesc).toContain('Carga 10/07/2026 custo real lançado');
    expect(crDesc).toContain('Cliente: Cliente Custo');
  });

  it('deve gerar detalhes discriminados para Custo Real', () => {
    const details = buildCustoRealAuditDetails([
      {
        id: 77,
        documentNumber: 'CP-77',
        eventDate: '2026-07-10',
        category: 'MATERIAIS',
        eventAmount: 890.4,
        description: 'Compra de material',
      },
    ]);

    expect(details.some(d => d.label === 'Eventos de custo' && d.value === '1')).toBe(true);
    expect(details.some(d => d.label === 'Categoria' && d.value === 'MATERIAIS')).toBe(true);
  });

  it('deve gerar detalhes de carga consolidada', () => {
    const details = buildLoadAuditDetails('2026-06-10', '2026-07-10', 1012, 12431, 405);

    expect(details.some(d => d.label === 'Período carregado' && d.value.includes('2026-06-10'))).toBe(true);
    expect(details.some(d => d.label === 'NFpg total' && d.value === '1012')).toBe(true);
  });
});
