import { createLogger, createRedis, type Redis } from '@feirinha/service-kit';
import type { Client } from '@opensearch-project/opensearch';
import type { Db, MongoClient } from 'mongodb';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { ensureIndexes } from '../../src/db/indexes.ts';
import { connectMongo } from '../../src/db/mongo.ts';
import { createOpenSearchClient } from '../../src/db/opensearch.ts';
import { productsCollection } from '../../src/modules/products/mongo-products.repository.ts';
import { createOpenSearchIndex } from '../../src/modules/search/opensearch-search-index.ts';
import { ensureSearchIndex } from '../../src/modules/search/search.admin.ts';

const SEARCH_ALIAS = 'cache_test';
const logger = createLogger({ name: 'test', level: 'silent' });

let mongo: MongoClient;
let db: Db;
let opensearch: Client;
let redis: Redis;
let app: ReturnType<typeof buildApp>;

interface ProductBody {
  id: string;
  slug: string;
  priceCents: number;
}

const product = (slug: string, priceCents = 3000) => ({
  slug,
  name: `Produto ${slug}`,
  description: 'Feito à mão.',
  priceCents,
  unit: 'unidade',
  category: 'padaria',
  attributes: { naturalFermentation: true, flour: 'centeio', glutenFree: false },
  producer: { name: 'Padaria Teste', city: 'Campinas', state: 'SP' },
});

const getProduct = (slug: string) => app.inject({ method: 'GET', url: `/products/${slug}` });

/** Altera o Mongo por fora da API, sem passar pela invalidação do cache. */
const setPriceBehindTheCache = (slug: string, priceCents: number) =>
  productsCollection(db).updateOne({ slug }, { $set: { priceCents } });

beforeAll(async () => {
  mongo = await connectMongo({ url: inject('mongoUrl') });
  db = mongo.db('catalog_cache_test');
  await db.dropDatabase();
  await ensureIndexes(db);
  opensearch = createOpenSearchClient(inject('opensearchUrl'));
  await ensureSearchIndex(opensearch, SEARCH_ALIAS);
  redis = createRedis({ url: inject('redisUrl'), logger });
  // Espera a conexão: o primeiro teste precisa do cache de pé.
  while (!redis.isReady) await new Promise((resolve) => setTimeout(resolve, 50));

  app = buildApp({
    db,
    search: createOpenSearchIndex({ client: opensearch, alias: SEARCH_ALIAS }),
    redis,
    logLevel: 'silent',
  });
  await app.ready();
});

beforeEach(async () => {
  await redis.flushAll();
});

afterAll(async () => {
  await app.close();
  await Promise.all([mongo.close(), opensearch.close(), redis.close()]);
});

describe('cache de produto por slug', () => {
  it('serve a segunda leitura do cache', async () => {
    await app.inject({ method: 'POST', url: '/products', payload: product('pao-centeio', 3000) });
    expect((await getProduct('pao-centeio')).json<ProductBody>().priceCents).toBe(3000);

    await setPriceBehindTheCache('pao-centeio', 9999);

    // Ainda vem do cache: prova que a leitura não foi ao Mongo.
    expect((await getProduct('pao-centeio')).json<ProductBody>().priceCents).toBe(3000);
  });

  it('escrita pela API invalida o cache', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/products', payload: product('pao-integral', 2800) })
    ).json<ProductBody>();
    await getProduct('pao-integral');

    await app.inject({
      method: 'PUT',
      url: `/products/${created.id}`,
      payload: product('pao-integral', 3100),
    });

    expect((await getProduct('pao-integral')).json<ProductBody>().priceCents).toBe(3100);
  });

  it('troca de slug invalida o slug antigo', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/products', payload: product('pao-velho') })
    ).json<ProductBody>();
    await getProduct('pao-velho');

    await app.inject({
      method: 'PUT',
      url: `/products/${created.id}`,
      payload: product('pao-novo'),
    });

    expect((await getProduct('pao-velho')).statusCode).toBe(404);
    expect((await getProduct('pao-novo')).statusCode).toBe(200);
  });

  it('guarda o "não existe" e apaga quando o produto é criado', async () => {
    expect((await getProduct('pao-de-queijo')).statusCode).toBe(404);
    // Inserido por fora: o 404 guardado continua valendo.
    await productsCollection(db).insertOne({
      ...product('pao-de-queijo'),
      category: 'padaria',
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    expect((await getProduct('pao-de-queijo')).statusCode).toBe(404);

    await app.inject({
      method: 'POST',
      url: '/products',
      payload: product('pao-de-queijo-mineiro'),
    });
    expect((await getProduct('pao-de-queijo-mineiro')).statusCode).toBe(200);
  });
});

describe('cache do lookup por id', () => {
  it('serve do cache e invalida na escrita', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/products', payload: product('broa', 1500) })
    ).json<ProductBody>();
    const lookup = async () =>
      (
        await app.inject({
          method: 'POST',
          url: '/products/lookup',
          payload: { ids: [created.id] },
        })
      ).json<{ items: ProductBody[] }>().items[0]?.priceCents;

    expect(await lookup()).toBe(1500);
    await setPriceBehindTheCache('broa', 9999);
    expect(await lookup()).toBe(1500);

    await app.inject({
      method: 'PUT',
      url: `/products/${created.id}`,
      payload: product('broa', 1700),
    });
    expect(await lookup()).toBe(1700);
  });
});

describe('com o Redis fora', () => {
  it('as leituras vão direto ao Mongo e a requisição segue', async () => {
    const offline = createRedis({ url: 'redis://127.0.0.1:1', logger });
    const degraded = buildApp({
      db,
      search: createOpenSearchIndex({ client: opensearch, alias: SEARCH_ALIAS }),
      redis: offline,
      logLevel: 'silent',
    });
    await app.inject({ method: 'POST', url: '/products', payload: product('bolo-de-fuba', 2200) });

    const res = await degraded.inject({ method: 'GET', url: '/products/bolo-de-fuba' });

    expect(res.statusCode).toBe(200);
    expect(res.json<ProductBody>().priceCents).toBe(2200);
    await degraded.close();
    offline.destroy();
  });
});
