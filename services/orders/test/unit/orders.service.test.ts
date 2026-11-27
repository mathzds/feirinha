import { describe, expect, it } from 'vitest';
import { createStaticCatalogGateway } from '../support/static-catalog-gateway.ts';
import type { OrdersRepository } from '../../src/modules/orders/orders.repository.ts';
import {
  createOrdersService,
  OrderNotFoundError,
  UnknownProductsError,
} from '../../src/modules/orders/orders.service.ts';
import type { NewOrder, Order } from '../../src/modules/orders/orders.types.ts';

const catalog = createStaticCatalogGateway([
  { id: 'queijo', name: 'Queijo Minas', priceCents: 4200 },
  { id: 'mel', name: 'Mel silvestre', priceCents: 3500 },
]);

function createInMemoryRepository(): OrdersRepository & { saved: NewOrder[] } {
  const orders = new Map<string, Order>();
  const saved: NewOrder[] = [];
  return {
    saved,
    async create(order) {
      saved.push(order);
      const created: Order = {
        ...order,
        id: crypto.randomUUID(),
        status: 'pending',
        createdAt: new Date(),
      };
      orders.set(created.id, created);
      return created;
    },
    async findById(id) {
      return orders.get(id) ?? null;
    },
  };
}

const customer = { name: 'Maria', email: 'maria@example.com' };

describe('OrdersService.placeOrder', () => {
  it('precifica os itens pelo catálogo e calcula o total', async () => {
    const repository = createInMemoryRepository();
    const service = createOrdersService({ repository, catalog });

    const order = await service.placeOrder({
      customer,
      items: [
        { productId: 'queijo', quantity: 2 },
        { productId: 'mel', quantity: 1 },
      ],
    });

    expect(order.items).toEqual([
      { productId: 'queijo', productName: 'Queijo Minas', unitPriceCents: 4200, quantity: 2 },
      { productId: 'mel', productName: 'Mel silvestre', unitPriceCents: 3500, quantity: 1 },
    ]);
    expect(order.totalCents).toBe(2 * 4200 + 3500);
    expect(order.status).toBe('pending');
  });

  it('junta linhas repetidas do mesmo produto', async () => {
    const repository = createInMemoryRepository();
    const service = createOrdersService({ repository, catalog });

    await service.placeOrder({
      customer,
      items: [
        { productId: 'mel', quantity: 1 },
        { productId: 'mel', quantity: 2 },
      ],
    });

    expect(repository.saved[0]?.items).toEqual([
      { productId: 'mel', productName: 'Mel silvestre', unitPriceCents: 3500, quantity: 3 },
    ]);
  });

  it('recusa o pedido inteiro se algum produto não existe', async () => {
    const repository = createInMemoryRepository();
    const service = createOrdersService({ repository, catalog });

    const attempt = service.placeOrder({
      customer,
      items: [
        { productId: 'queijo', quantity: 1 },
        { productId: 'nao-existe', quantity: 1 },
      ],
    });

    await expect(attempt).rejects.toBeInstanceOf(UnknownProductsError);
    await expect(attempt).rejects.toMatchObject({
      statusCode: 422,
      details: { productIds: ['nao-existe'] },
    });
    expect(repository.saved).toHaveLength(0);
  });
});

describe('OrdersService.getOrder', () => {
  it('lança OrderNotFoundError para id desconhecido', async () => {
    const service = createOrdersService({ repository: createInMemoryRepository(), catalog });

    await expect(service.getOrder(crypto.randomUUID())).rejects.toBeInstanceOf(OrderNotFoundError);
  });
});
