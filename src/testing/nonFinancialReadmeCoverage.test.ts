import { describe, expect, it } from 'vitest';
import {
  buildComprasKpisReais,
  buildRhData,
  buildSuprimentosData,
  SiengeBancoSnapshot,
} from '../bancoData';

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function baseSnapshot(): SiengeBancoSnapshot {
  return {
    obras: { items: [] },
    clientes: { items: [] },
    empresas: { items: [] },
    compras: { items: [] },
    financeiro: { datasets: {} },
    usuarios: { items: [] },
    insumos: { items: [] },
    comprasItens: { items: [] },
    rh: { datasets: {} },
  };
}

describe('Cobertura de KPIs não financeiros dos READMEs', () => {
  it('deve calcular KPIs de Compras a partir de pedidos reais', () => {
    const snapshot = baseSnapshot();
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);

    snapshot.compras.items = [
      {
        id: 1,
        date: iso(lastMonth),
        totalAmount: 1_000_000,
        status: 'PENDING',
        authorized: false,
        deliveryLate: true,
      },
      {
        id: 2,
        date: iso(lastMonth),
        totalAmount: 2_000_000,
        status: 'FULLY_DELIVERED',
        authorized: true,
        deliveryLate: false,
      },
    ];

    const kpis = buildComprasKpisReais(snapshot);

    expect(kpis.totalCompradoMes).toBe(3);
    expect(kpis.totalCompradoAcumulado).toBe(3);
    expect(kpis.pedidosEmAberto).toBe(1);
    expect(kpis.atrasosEntrega).toBe(1);
  });

  it('deve montar Suprimentos usando comprasItens (quando disponível)', () => {
    const snapshot = baseSnapshot();
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);

    snapshot.comprasItens = {
      items: [
        {
          orderId: 10,
          orderNumber: '10',
          date: iso(lastMonth),
          status: 'FULLY_DELIVERED',
          totalPrice: 1500,
          resourceDescription: 'Cimento CP-II',
          supplierId: 99,
          authorized: true,
          deliveryLate: false,
        },
      ],
    };

    const data = buildSuprimentosData(snapshot);

    expect(data.comprado.length).toBe(1);
    expect(data.entregue.length).toBe(1);
    expect(data.totalComprado).toBe(1500);
  });

  it('deve montar RH com usuarios ativos por obras e compras', () => {
    const snapshot = baseSnapshot();

    snapshot.obras.items = [
      {
        id: 100,
        name: 'Obra RH',
        createdBy: 'GESTOR_OBRA',
        modificationDate: '2026-07-01',
      },
    ];

    snapshot.compras.items = [
      {
        id: 200,
        buyerId: 'COMPRADOR_1',
        date: '2026-07-01',
      },
    ];

    snapshot.usuarios.items = [
      { id: 'GESTOR_OBRA', nome: 'Gestor', fontes: ['obras'] },
      { id: 'COMPRADOR_1', nome: 'Comprador', fontes: ['compras'] },
      { id: 'INATIVO', nome: 'Inativo', fontes: ['compras'] },
    ];

    snapshot.rh = {
      datasets: {
        funcionarios: { total: 12, items: [] },
      },
    };

    const rhData = buildRhData(snapshot);

    expect(rhData.totalUsuarios).toBe(2);
    expect(rhData.usuariosObras).toBe(1);
    expect(rhData.usuariosCompras).toBe(1);
    expect(rhData.funcionariosErp).toBe(12);
  });
});
