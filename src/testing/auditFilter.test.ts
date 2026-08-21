import { describe, expect, it } from 'vitest';
import { filterAuditEntries } from '../modules/financeiro/services/auditFilter';
import { AuditEntry } from '../types';

const entries: AuditEntry[] = [
  {
    id: '1',
    timestamp: '2026-07-10T12:26:38.991Z',
    module: 'NFpg',
    title: 'NFpg sincronizado',
    description: 'Janela 2026-07-07 até 2026-07-10 · baixados 16 · total em backup 1012',
    details: [
      { label: 'Valor total NF', value: 'R$ 1.250,50' },
      { label: 'Última NF', value: 'NF-001' },
    ],
  },
  {
    id: '2',
    timestamp: '2026-07-10T12:26:36.393Z',
    module: 'Rfaturada',
    title: 'Rfaturada sincronizado',
    description: 'Janela 2026-07-07 até 2026-07-10 · baixados 229 · total em backup 12431',
    rawTransactions: [{ id: 'TRX-77', novoCampoSienge: 'ATUALIZADO' }],
  },
  {
    id: '3',
    timestamp: '2026-07-10T12:26:35.000Z',
    module: 'Sistema',
    title: 'Carga de backup aplicada',
    description: 'Período 2026-06-10 até 2026-07-10 · NFpg 1012 · Rfaturada 12431 · CustoReal 405',
  },
];

describe('filterAuditEntries', () => {
  it('deve filtrar por módulo', () => {
    const result = filterAuditEntries(entries, 'NFpg', '');
    expect(result).toHaveLength(1);
    expect(result[0].module).toBe('NFpg');
  });

  it('deve filtrar por texto em descrição e título', () => {
    const result = filterAuditEntries(entries, 'Todos', 'total em backup 12431');
    expect(result).toHaveLength(1);
    expect(result[0].module).toBe('Rfaturada');
  });

  it('deve filtrar por data no timestamp', () => {
    const result = filterAuditEntries(entries, 'Todos', '2026-07-10');
    expect(result).toHaveLength(3);
  });

  it('deve combinar módulo + busca textual', () => {
    const result = filterAuditEntries(entries, 'Sistema', 'periodo 2026-06-10');
    expect(result).toHaveLength(1);
    expect(result[0].module).toBe('Sistema');
  });

  it('deve buscar por campos discriminados de detalhe', () => {
    const result = filterAuditEntries(entries, 'Todos', 'nf-001');
    expect(result).toHaveLength(1);
    expect(result[0].module).toBe('NFpg');
  });

  it('deve buscar no payload completo da transação', () => {
    const result = filterAuditEntries(entries, 'Todos', 'ATUALIZADO');
    expect(result).toHaveLength(1);
    expect(result[0].module).toBe('Rfaturada');
  });
});
