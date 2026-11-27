import { describe, expect, it } from 'vitest';
import { buildSearchBody, parseSearchResponse } from '../../src/modules/search/search.query.ts';
import type { SearchParams } from '../../src/modules/search/search.types.ts';

const params = (overrides: Partial<SearchParams> = {}): SearchParams => ({
  categories: [],
  states: [],
  prices: [],
  sort: 'relevance',
  page: 1,
  limit: 24,
  ...overrides,
});

type AggFilter = { filter: { bool: { filter: unknown[] } } };

describe('buildSearchBody', () => {
  it('sem texto nem filtro, busca tudo', () => {
    const body = buildSearchBody(params());

    expect(body.query).toEqual({ match_all: {} });
    expect(body.post_filter).toEqual({ bool: { filter: [] } });
  });

  it('com texto, procura em nome, produtor e descrição', () => {
    const body = buildSearchBody(params({ q: 'queijo' }));

    expect(JSON.stringify(body.query)).toContain('"name^3"');
    expect(JSON.stringify(body.query)).toContain('"fuzziness":"AUTO"');
  });

  it('aplica os filtros só nos resultados, não nas facetas', () => {
    const body = buildSearchBody(params({ categories: ['laticinios'], states: ['MG'] }));

    expect(body.post_filter.bool.filter).toEqual([
      { terms: { category: ['laticinios'] } },
      { terms: { 'producer.state': ['MG'] } },
    ]);
  });

  it('conta cada faceta com os filtros das outras, menos o dela', () => {
    const body = buildSearchBody(params({ categories: ['laticinios'], states: ['MG'] }));
    const aggs = body.aggs as Record<'category' | 'state' | 'price', AggFilter>;

    expect(aggs.category.filter.bool.filter).toEqual([{ terms: { 'producer.state': ['MG'] } }]);
    expect(aggs.state.filter.bool.filter).toEqual([{ terms: { category: ['laticinios'] } }]);
    expect(aggs.price.filter.bool.filter).toHaveLength(2);
  });

  it('transforma faixas de preço em ranges, com qualquer uma valendo', () => {
    const body = buildSearchBody(params({ prices: ['0-2000', '6000-'] }));

    expect(body.post_filter.bool.filter).toEqual([
      {
        bool: {
          should: [
            { range: { priceCents: { lt: 2000 } } },
            { range: { priceCents: { gte: 6000 } } },
          ],
          minimum_should_match: 1,
        },
      },
    ]);
  });

  it('pagina e ordena', () => {
    const body = buildSearchBody(params({ page: 3, limit: 10, sort: 'price_desc' }));

    expect(body.from).toBe(20);
    expect(body.size).toBe(10);
    expect(body.sort[0]).toEqual({ priceCents: 'desc' });
  });
});

describe('parseSearchResponse', () => {
  it('converte hits e buckets', () => {
    const result = parseSearchResponse({
      hits: {
        total: { value: 1 },
        hits: [
          {
            _source: {
              id: 'a1',
              slug: 'mel',
              name: 'Mel',
              description: 'x',
              priceCents: 3500,
              unit: 'pote',
              category: 'mercearia',
              producer: { name: 'Apiário', city: 'Atibaia', state: 'SP' },
              updatedAt: '2026-11-27T00:00:00.000Z',
            },
          },
        ],
      },
      aggregations: {
        category: { values: { buckets: [{ key: 'mercearia', doc_count: 1 }] } },
        state: { values: { buckets: [{ key: 'SP', doc_count: 1 }] } },
        price: { values: { buckets: [{ key: '2000-4000', doc_count: 1 }] } },
      },
    });

    expect(result.total).toBe(1);
    expect(result.items[0]).not.toHaveProperty('description');
    expect(result.facets.price).toEqual([{ value: '2000-4000', count: 1 }]);
  });
});
