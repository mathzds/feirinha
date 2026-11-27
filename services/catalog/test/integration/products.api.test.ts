import type { Client } from '@opensearch-project/opensearch';
import type { Db, MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { ensureIndexes } from '../../src/db/indexes.ts';
import { connectMongo } from '../../src/db/mongo.ts';
import { createOpenSearchClient } from '../../src/db/opensearch.ts';
import {
  createMongoProductsRepository,
  productsCollection,
} from '../../src/modules/products/mongo-products.repository.ts';
import { productInputSchema } from '../../src/modules/products/products.schemas.ts';
import { createOpenSearchIndex } from '../../src/modules/search/opensearch-search-index.ts';
import { ensureSearchIndex } from '../../src/modules/search/search.admin.ts';
import { seedProducts } from '../../src/seed/products.ts';

const SEARCH_ALIAS = 'products_api_test';

let client: MongoClient;
let opensearch: Client;
let db: Db;
let app: ReturnType<typeof buildApp>;

interface ProductBody {
  id: string;
  slug: string;
  category: string;
  priceCents: number;
  attributes: Record<string, unknown>;
  updatedAt: string;
}
interface PageBody {
  items: ProductBody[];
  nextCursor: string | null;
}

const newProduct = (slug: string) => ({
  slug,
  name: 'Queijo de cabra',
  description: 'Maturado por 40 dias.',
  priceCents: 5200,
  unit: 'peça de 300 g',
  category: 'laticinios',
  attributes: { milk: 'cabra', rawMilk: true, agingDays: 40 },
  producer: { name: 'Capril da Serra', city: 'Cunha', state: 'SP' },
});

async function seed(): Promise<void> {
  const repository = createMongoProductsRepository(db);
  for (const product of seedProducts) {
    await repository.insertIfMissing(productInputSchema.parse(product));
  }
}

beforeAll(async () => {
  client = await connectMongo({ url: inject('mongoUrl') });
  db = client.db('catalog_api_test');
  await db.dropDatabase();
  await ensureIndexes(db);
  await seed();
  opensearch = createOpenSearchClient(inject('opensearchUrl'));
  await ensureSearchIndex(opensearch, SEARCH_ALIAS);
  app = buildApp({
    db,
    search: createOpenSearchIndex({ client: opensearch, alias: SEARCH_ALIAS }),
    logLevel: 'silent',
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await Promise.all([client.close(), opensearch.close()]);
});

describe('GET /products', () => {
  it('pagina por cursor sem repetir nem pular produto', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const query: string = cursor ? `?limit=5&cursor=${cursor}` : '?limit=5';
      const res = await app.inject({ method: 'GET', url: `/products${query}` });
      expect(res.statusCode).toBe(200);
      const page = res.json<PageBody>();
      seen.push(...page.items.map((p) => p.slug));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);

    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toEqual(expect.arrayContaining(seedProducts.map((p) => p.slug)));
  });

  it('filtra por categoria', async () => {
    const res = await app.inject({ method: 'GET', url: '/products?category=laticinios' });

    const { items } = res.json<PageBody>();
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((p) => p.category === 'laticinios')).toBe(true);
  });

  it('recusa categoria inexistente', async () => {
    const res = await app.inject({ method: 'GET', url: '/products?category=eletronicos' });

    expect(res.statusCode).toBe(400);
  });
});

describe('GET /products/:slug', () => {
  it('devolve o produto com os atributos da categoria', async () => {
    const res = await app.inject({ method: 'GET', url: '/products/cafe-torra-media' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      category: 'bebidas',
      attributes: { roast: 'media', altitudeMeters: 1200 },
    });
  });

  it('responde 404 para slug inexistente, também no HEAD', async () => {
    const get = await app.inject({ method: 'GET', url: '/products/nao-existe' });
    const head = await app.inject({ method: 'HEAD', url: '/products/nao-existe' });

    expect(get.statusCode).toBe(404);
    expect(get.json()).toMatchObject({ code: 'PRODUCT_NOT_FOUND' });
    expect(head.statusCode).toBe(404);
  });
});

describe('POST /products', () => {
  it('cria o produto e recusa slug repetido', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/products',
      payload: newProduct('queijo-de-cabra'),
    });
    const duplicate = await app.inject({
      method: 'POST',
      url: '/products',
      payload: newProduct('queijo-de-cabra'),
    });

    expect(created.statusCode).toBe(201);
    expect(created.headers.location).toBe('/products/queijo-de-cabra');
    expect(created.json<ProductBody>().id).toMatch(/^[a-f0-9]{24}$/);
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ code: 'SLUG_TAKEN' });
  });

  it('recusa atributos que não são da categoria', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/products',
      payload: { ...newProduct('queijo-errado'), attributes: { roast: 'media' } },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});

describe('PUT /products/:id', () => {
  it('substitui o produto e atualiza o updatedAt', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/products', payload: newProduct('queijo-preco') })
    ).json<ProductBody>();

    const res = await app.inject({
      method: 'PUT',
      url: `/products/${created.id}`,
      payload: { ...newProduct('queijo-preco'), priceCents: 4800 },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json<ProductBody>().priceCents).toBe(4800);
    expect(Date.parse(res.json<ProductBody>().updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(created.updatedAt),
    );
  });

  it('esconde da vitrine o produto desativado', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/products', payload: newProduct('queijo-inativo') })
    ).json<ProductBody>();

    await app.inject({
      method: 'PUT',
      url: `/products/${created.id}`,
      payload: { ...newProduct('queijo-inativo'), active: false },
    });

    const bySlug = await app.inject({ method: 'GET', url: '/products/queijo-inativo' });
    const lookup = await app.inject({
      method: 'POST',
      url: '/products/lookup',
      payload: { ids: [created.id] },
    });
    expect(bySlug.statusCode).toBe(404);
    expect(lookup.json<{ items: unknown[] }>().items).toEqual([]);
  });

  it('responde 404 para id inexistente', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/products/000000000000000000000000',
      payload: newProduct('qualquer'),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /products/lookup', () => {
  it('devolve só os produtos que existem e ignora ids malformados', async () => {
    const queijo = (
      await app.inject({ method: 'GET', url: '/products/queijo-minas-meia-cura' })
    ).json<ProductBody>();

    const res = await app.inject({
      method: 'POST',
      url: '/products/lookup',
      payload: { ids: [queijo.id, queijo.id, '000000000000000000000000', 'p01'] },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json<{ items: ProductBody[] }>().items.map((p) => p.slug)).toEqual([
      'queijo-minas-meia-cura',
    ]);
  });
});

describe('infra', () => {
  it('fica ready com o MongoDB de pé', async () => {
    const res = await app.inject({ method: 'GET', url: '/readyz' });

    expect(res.json()).toEqual({ status: 'ok', checks: { mongodb: 'ok' } });
  });

  it('seed e índices são idempotentes', async () => {
    const before = await productsCollection(db).countDocuments();

    await seed();
    await ensureIndexes(db);

    expect(await productsCollection(db).countDocuments()).toBe(before);
  });

  it('seed não desfaz edição feita pela API', async () => {
    const mel = (
      await app.inject({ method: 'GET', url: '/products/mel-silvestre' })
    ).json<ProductBody>();
    const seedMel = seedProducts.find((p) => p.slug === 'mel-silvestre');
    await app.inject({
      method: 'PUT',
      url: `/products/${mel.id}`,
      payload: { ...seedMel, priceCents: 3990 },
    });

    await seed();

    const after = await app.inject({ method: 'GET', url: '/products/mel-silvestre' });
    expect(after.json<ProductBody>().priceCents).toBe(3990);
  });
});
