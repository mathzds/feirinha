import type { Client } from '@opensearch-project/opensearch';
import type { Db, MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { ensureIndexes } from '../../src/db/indexes.ts';
import { connectMongo } from '../../src/db/mongo.ts';
import { createOpenSearchClient } from '../../src/db/opensearch.ts';
import { createMongoProductsRepository } from '../../src/modules/products/mongo-products.repository.ts';
import { productInputSchema } from '../../src/modules/products/products.schemas.ts';
import { createOpenSearchIndex } from '../../src/modules/search/opensearch-search-index.ts';
import { checkConsistency, reindexAll } from '../../src/modules/search/search.admin.ts';
import { seedProducts } from '../../src/seed/products.ts';

const ALIAS = 'search_test';

let mongo: MongoClient;
let db: Db;
let opensearch: Client;
let app: ReturnType<typeof buildApp>;

interface Hit {
  slug: string;
  name: string;
  priceCents: number;
  category: string;
}
interface SearchBody {
  total: number;
  items: Hit[];
  facets: Record<'category' | 'state' | 'price', Array<{ value: string; count: number }>>;
}

const search = async (query: string) =>
  (await app.inject({ method: 'GET', url: `/search?${query}` })).json<SearchBody>();
const slugs = (body: SearchBody) => body.items.map((i) => i.slug);
const refresh = () => opensearch.indices.refresh({ index: ALIAS });

const newProduct = (slug: string, name: string) => ({
  slug,
  name,
  description: 'Feito em pequenos lotes.',
  priceCents: 2900,
  unit: 'pote de 300 g',
  category: 'mercearia',
  attributes: { ingredients: ['goiaba', 'açúcar'] },
  producer: { name: 'Doces da Serra', city: 'Ponte Nova', state: 'MG' },
});

beforeAll(async () => {
  mongo = await connectMongo({ url: inject('mongoUrl') });
  db = mongo.db('catalog_search_test');
  await db.dropDatabase();
  await ensureIndexes(db);
  const repository = createMongoProductsRepository(db);
  for (const product of seedProducts) {
    await repository.insertIfMissing(productInputSchema.parse(product));
  }

  opensearch = createOpenSearchClient(inject('opensearchUrl'));
  await reindexAll(opensearch, ALIAS, repository.iterateActive());

  app = buildApp({
    db,
    search: createOpenSearchIndex({ client: opensearch, alias: ALIAS }),
    logLevel: 'silent',
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await Promise.all([mongo.close(), opensearch.close()]);
});

describe('relevância', () => {
  it('traz o produto procurado em primeiro', async () => {
    expect(slugs(await search('q=queijo'))[0]).toBe('queijo-minas-meia-cura');
  });

  it('ignora acento', async () => {
    expect(slugs(await search('q=cafe'))).toContain('cafe-torra-media');
  });

  it('acha pelo plural', async () => {
    expect(slugs(await search('q=queijos'))).toContain('queijo-minas-meia-cura');
  });

  it('tolera um erro de digitação', async () => {
    expect(slugs(await search('q=qeijo'))).toContain('queijo-minas-meia-cura');
  });

  it('acha pelo nome do produtor', async () => {
    expect(slugs(await search('q=dois%20irmaos'))).toEqual(['queijo-minas-meia-cura']);
  });
});

describe('facetas e filtros', () => {
  it('sem texto, conta todos os produtos nas facetas', async () => {
    const body = await search('');

    expect(body.total).toBe(seedProducts.length);
    const sum = body.facets.category.reduce((total, f) => total + f.count, 0);
    expect(sum).toBe(seedProducts.length);
  });

  it('filtra por categoria sem esconder as outras categorias da faceta', async () => {
    const body = await search('category=laticinios');

    expect(body.items.every((i) => i.category === 'laticinios')).toBe(true);
    expect(body.facets.category.map((f) => f.value)).toEqual(
      expect.arrayContaining(['laticinios', 'mercearia', 'bebidas']),
    );
  });

  it('cruza filtros de facetas diferentes', async () => {
    const body = await search('category=laticinios&state=SP');

    expect(body.total).toBe(0);
  });

  it('filtra por faixa de preço', async () => {
    const body = await search('price=0-2000');

    expect(body.total).toBeGreaterThan(0);
    expect(body.items.every((i) => i.priceCents < 2000)).toBe(true);
  });

  it('ordena por preço', async () => {
    const prices = (await search('sort=price_asc&limit=48')).items.map((i) => i.priceCents);

    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('pagina', async () => {
    const body = await search('limit=5&page=3');

    expect(body.total).toBe(seedProducts.length);
    expect(body.items).toHaveLength(seedProducts.length - 10);
  });

  it('recusa filtro inválido', async () => {
    const res = await app.inject({ method: 'GET', url: '/search?price=barato' });

    expect(res.statusCode).toBe(400);
  });
});

describe('autocomplete', () => {
  it('sugere pelo começo da palavra, sem precisar de acento', async () => {
    const res = await app.inject({ method: 'GET', url: '/search/suggest?q=caf' });

    expect(res.json<{ items: Hit[] }>().items.map((i) => i.name)).toContain(
      'Café especial torra média',
    );
  });
});

describe('dual-write', () => {
  it('produto criado ou desativado pela API aparece ou some da busca', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/products',
      payload: newProduct('goiabada-cascao', 'Goiabada cascão'),
    });
    await refresh();
    expect(slugs(await search('q=goiabada'))).toEqual(['goiabada-cascao']);

    await app.inject({
      method: 'PUT',
      url: `/products/${created.json<{ id: string }>().id}`,
      payload: { ...newProduct('goiabada-cascao', 'Goiabada cascão'), active: false },
    });
    await refresh();
    expect((await search('q=goiabada')).total).toBe(0);
  });

  it('com a busca fora, a escrita passa e a busca fica para trás até reindexar', async () => {
    // Mesmo banco, mas um OpenSearch que não existe: simula a busca fora do ar.
    const offline = createOpenSearchClient('http://127.0.0.1:1');
    const degraded = buildApp({
      db,
      search: createOpenSearchIndex({ client: offline, alias: ALIAS }),
      logLevel: 'silent',
    });

    const created = await degraded.inject({
      method: 'POST',
      url: '/products',
      payload: newProduct('doce-de-abobora', 'Doce de abóbora'),
    });
    const searchWhileDown = await degraded.inject({ method: 'GET', url: '/search?q=abobora' });
    await degraded.close();
    await offline.close();

    expect(created.statusCode).toBe(201);
    expect(searchWhileDown.statusCode).toBe(503);
    expect(searchWhileDown.json()).toMatchObject({ code: 'SEARCH_UNAVAILABLE' });

    // O Mongo tem o produto; a busca (de volta no ar) não. É a inconsistência do dual-write.
    expect((await app.inject({ method: 'GET', url: '/products/doce-de-abobora' })).statusCode).toBe(
      200,
    );
    expect((await search('q=abobora')).total).toBe(0);

    // A checagem de consistência acusa a divergência...
    const repository = createMongoProductsRepository(db);
    const drift = await checkConsistency(opensearch, ALIAS, repository.iterateActive());
    expect(drift.missing).toEqual(['doce-de-abobora']);

    // ...e a reindexação a partir do Mongo corrige.
    await reindexAll(opensearch, ALIAS, repository.iterateActive());
    expect(slugs(await search('q=abobora'))).toEqual(['doce-de-abobora']);
    const clean = await checkConsistency(opensearch, ALIAS, repository.iterateActive());
    expect([...clean.missing, ...clean.stale, ...clean.orphaned]).toEqual([]);
  });
});

describe('reindexação', () => {
  it('troca o índice por trás do alias e apaga o antigo', async () => {
    const before = Object.keys((await opensearch.indices.getAlias({ name: ALIAS })).body);

    const result = await reindexAll(
      opensearch,
      ALIAS,
      createMongoProductsRepository(db).iterateActive(),
    );

    const after = Object.keys((await opensearch.indices.getAlias({ name: ALIAS })).body);
    expect(after).toEqual([result.index]);
    expect(result.removed).toEqual(before);
    expect((await opensearch.indices.exists({ index: before[0] ?? '' })).body).toBe(false);
    expect((await search('')).total).toBe(result.count);
  });
});
