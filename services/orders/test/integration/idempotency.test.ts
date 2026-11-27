import { createLogger, createRedis, type Redis } from '@feirinha/service-kit';
import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { createDataSource } from '../../src/db/data-source.ts';
import { createRedisIdempotencyStore } from '../../src/idempotency/idempotency.ts';
import { catalogProducts, mel, queijo } from '../support/products.ts';
import { createStaticCatalogGateway } from '../support/static-catalog-gateway.ts';

const logger = createLogger({ name: 'test', level: 'silent' });

let dataSource: DataSource;
let redis: Redis;
let app: ReturnType<typeof buildApp>;

const order = (email: string, quantity = 1) => ({
  customer: { name: 'Maria Teste', email },
  items: [{ productId: queijo.id, quantity }],
});

const place = (body: unknown, key?: string) =>
  app.inject({
    method: 'POST',
    url: '/orders',
    payload: body as Record<string, unknown>,
    headers: key ? { 'idempotency-key': key } : {},
  });

async function ordersFor(email: string): Promise<number> {
  const [row] = await dataSource.query<{ count: string }[]>(
    'SELECT count(*) FROM orders WHERE customer_email = $1',
    [email],
  );
  return Number(row?.count);
}

beforeAll(async () => {
  dataSource = await createDataSource({ url: inject('databaseUrl') }).initialize();
  redis = createRedis({ url: inject('redisUrl'), logger });
  while (!redis.isReady) await new Promise((resolve) => setTimeout(resolve, 50));
  app = buildApp({
    dataSource,
    catalog: createStaticCatalogGateway(catalogProducts),
    idempotency: createRedisIdempotencyStore(redis, logger),
    logLevel: 'silent',
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await Promise.all([dataSource.destroy(), redis.close()]);
});

describe('Idempotency-Key no POST /orders', () => {
  it('repetir a mesma chave devolve o mesmo pedido sem criar outro', async () => {
    const key = randomUUID();
    const email = `${key}@example.com`;

    const first = await place(order(email), key);
    const second = await place(order(email), key);

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json<{ id: string }>().id).toBe(first.json<{ id: string }>().id);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(second.headers.location).toBe(first.headers.location);
    expect(await ordersFor(email)).toBe(1);
  });

  it('recusa a mesma chave com outro corpo', async () => {
    const key = randomUUID();
    const email = `${key}@example.com`;
    await place(order(email, 1), key);

    const res = await place(order(email, 2), key);

    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
    expect(await ordersFor(email)).toBe(1);
  });

  it('duas requisições simultâneas com a mesma chave criam um pedido só', async () => {
    const key = randomUUID();
    const email = `${key}@example.com`;

    const results = await Promise.all([place(order(email), key), place(order(email), key)]);

    // Uma cria. A outra chega com o pedido em andamento (409) ou já pronto (replay 201).
    const statuses = results.map((r) => r.statusCode).sort();
    expect([
      [201, 201],
      [201, 409],
    ]).toContainEqual(statuses);
    expect(await ordersFor(email)).toBe(1);
  });

  it('libera a chave quando o pedido falha, para a nova tentativa passar', async () => {
    const key = randomUUID();
    const email = `${key}@example.com`;
    const invalid = {
      customer: { name: 'Maria', email },
      items: [{ productId: 'nao-existe', quantity: 1 }],
    };

    const failed = await place(invalid, key);
    const retry = await place(
      { ...order(email), items: [{ productId: mel.id, quantity: 1 }] },
      key,
    );

    expect(failed.statusCode).toBe(422);
    expect(failed.json()).toMatchObject({ code: 'UNKNOWN_PRODUCTS' });
    expect(retry.statusCode).toBe(201);
    expect(retry.headers['idempotent-replayed']).toBeUndefined();
  });

  it('sem a chave, cada requisição cria um pedido', async () => {
    const email = `${randomUUID()}@example.com`;

    await place(order(email));
    await place(order(email));

    expect(await ordersFor(email)).toBe(2);
  });

  it('recusa chave mal formada', async () => {
    const res = await place(order('x@example.com'), 'curta');

    expect(res.statusCode).toBe(400);
  });

  it('com o Redis fora, o checkout segue sem a garantia', async () => {
    const offline = createRedis({ url: 'redis://127.0.0.1:1', logger });
    const degraded = buildApp({
      dataSource,
      catalog: createStaticCatalogGateway(catalogProducts),
      idempotency: createRedisIdempotencyStore(offline, logger),
      logLevel: 'silent',
    });

    const res = await degraded.inject({
      method: 'POST',
      url: '/orders',
      payload: order(`${randomUUID()}@example.com`),
      headers: { 'idempotency-key': randomUUID() },
    });

    expect(res.statusCode).toBe(201);
    await degraded.close();
    offline.destroy();
  });
});
