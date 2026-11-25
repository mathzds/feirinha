import { products } from '@feirinha/catalog-seed';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { createStaticCatalogGateway } from '../../src/catalog/catalog-gateway.ts';
import { createDataSource } from '../../src/db/data-source.ts';

let dataSource: DataSource;
let app: ReturnType<typeof buildApp>;

async function countOrders(): Promise<string | undefined> {
  const [row] = await dataSource.query<{ count: string }[]>('SELECT count(*) FROM orders');
  return row?.count;
}

const [queijo, mel] = products;
if (!queijo || !mel) throw new Error('seed must have at least two products');

beforeAll(async () => {
  dataSource = await createDataSource({ url: inject('databaseUrl') }).initialize();
  app = buildApp({
    dataSource,
    catalog: createStaticCatalogGateway(products),
    logLevel: 'silent',
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await dataSource.destroy();
});

describe('POST /orders', () => {
  it('cria o pedido com preço do servidor e permite buscá-lo', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: {
        customer: { name: 'Maria Teste', email: 'maria@example.com' },
        items: [
          { productId: queijo.id, quantity: 2 },
          { productId: mel.id, quantity: 1 },
        ],
      },
    });

    expect(created.statusCode).toBe(201);
    const order = created.json<{ id: string; totalCents: number }>();
    expect(created.headers.location).toBe(`/orders/${order.id}`);
    expect(order.totalCents).toBe(queijo.priceCents * 2 + mel.priceCents);

    const fetched = await app.inject({ method: 'GET', url: `/orders/${order.id}` });

    expect(fetched.statusCode).toBe(200);
    expect(fetched.json()).toMatchObject({
      id: order.id,
      status: 'pending',
      currency: 'BRL',
      customer: { name: 'Maria Teste', email: 'maria@example.com' },
      totalCents: order.totalCents,
    });
    expect(fetched.json<{ items: unknown[] }>().items).toHaveLength(2);
  });

  it('ignora preço enviado pelo cliente', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: {
        customer: { name: 'Espertinho', email: 'x@example.com' },
        items: [{ productId: queijo.id, quantity: 1, unitPriceCents: 1 }],
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ totalCents: queijo.priceCents });
  });

  it('responde 422 e não grava nada quando um produto não existe', async () => {
    const before = await countOrders();

    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: {
        customer: { name: 'Maria', email: 'maria@example.com' },
        items: [{ productId: 'nao-existe', quantity: 1 }],
      },
    });

    const after = await countOrders();
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ code: 'UNKNOWN_PRODUCTS' });
    expect(after).toBe(before);
  });

  it('responde 400 para pedido sem itens', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: { customer: { name: 'Maria', email: 'maria@example.com' }, items: [] },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});

describe('GET /orders/:id', () => {
  it('responde 404 para pedido inexistente', async () => {
    const res = await app.inject({ method: 'GET', url: `/orders/${crypto.randomUUID()}` });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: 'ORDER_NOT_FOUND' });
  });
});

describe('HEAD /orders/:id', () => {
  // O web usa no proxy para responder 404 antes de renderizar a página do pedido.
  it('responde 200 para pedido existente e 404 para inexistente, sem corpo', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      payload: {
        customer: { name: 'Maria', email: 'maria@example.com' },
        items: [{ productId: mel.id, quantity: 1 }],
      },
    });
    const { id } = created.json<{ id: string }>();

    const found = await app.inject({ method: 'HEAD', url: `/orders/${id}` });
    const missing = await app.inject({ method: 'HEAD', url: `/orders/${crypto.randomUUID()}` });

    expect(found.statusCode).toBe(200);
    expect(found.body).toBe('');
    expect(missing.statusCode).toBe(404);
    expect(missing.body).toBe('');
  });
});

describe('infra', () => {
  it('fica ready com o Postgres de pé', async () => {
    const res = await app.inject({ method: 'GET', url: '/readyz' });

    expect(res.json()).toEqual({ status: 'ok', checks: { postgres: 'ok' } });
  });
});
