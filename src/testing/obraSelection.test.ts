import { describe, expect, it } from 'vitest';
import { resolveObraSelection } from '../modules/financeiro/services/obraSelection';
import type { FilterState, Project5DDetails } from '../types';

const previous: FilterState = {
  obra: 'Todas',
  periodo: 'Este Mês',
  cliente: 'Todos',
  empresa: 'Todas',
  responsavel: 'Todos',
};

const projects: Project5DDetails[] = [
  {
    id: '1',
    name: 'Obra A',
    cliente: 'Cliente A',
    tipo: 'Residencial',
    contrato: 'C-01',
    valorContratado: 1_000_000,
    prazoContratual: '12 meses',
    gerenteObra: 'João',
    descricaoEscopo: 'Escopo',
    quantitativos: [],
    cronograma: [],
    datas: {
      terminoPrevisto: '2026-07-10',
      terminoReprogramado: '2026-07-10',
      atrasoDias: 0,
    },
    custosEtapa: [],
  },
];

describe('resolveObraSelection', () => {
  it('mantém Todas como default e limpa filtros dependentes', () => {
    const result = resolveObraSelection(previous, 'Todas', projects);

    expect(result).toEqual({
      obra: 'Todas',
      periodo: 'Este Mês',
      cliente: 'Todos',
      empresa: 'Todas',
      responsavel: 'Todos',
    });
  });

  it('preenche cliente e responsável ao selecionar uma obra existente', () => {
    const result = resolveObraSelection(previous, 'Obra A', projects);

    expect(result).toEqual({
      obra: 'Obra A',
      periodo: 'Este Mês',
      cliente: 'Cliente A',
      empresa: 'Todas',
      responsavel: 'João',
    });
  });
});