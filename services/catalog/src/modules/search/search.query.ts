import {
  PRICE_RANGES,
  type FacetValue,
  type SearchParams,
  type SearchResult,
} from './search.types.ts';
import type { SearchDocument } from './search.index.ts';

type Clause = Record<string, unknown>;

const FACET_SIZE = 50;

/**
 * Monta a consulta ao OpenSearch. Função pura: dá para testar sem cluster.
 *
 * Facetas disjuntivas: os filtros vão no post_filter (afetam só os resultados), e a
 * contagem de cada faceta aplica os filtros das outras, menos o dela. Assim, marcar
 * "Laticínios" não faz "Bebidas" sumir da lista de categorias.
 */
export function buildSearchBody(params: SearchParams) {
  const filters = {
    category: params.categories.length > 0 ? { terms: { category: params.categories } } : undefined,
    state: params.states.length > 0 ? { terms: { 'producer.state': params.states } } : undefined,
    price: params.prices.length > 0 ? priceFilter(params.prices) : undefined,
  };
  const except = (facet: keyof typeof filters): Clause[] =>
    (Object.entries(filters) as Array<[keyof typeof filters, Clause | undefined]>)
      .filter(([name, clause]) => name !== facet && clause !== undefined)
      .map(([, clause]) => clause as Clause);
  const all = Object.values(filters).filter((clause): clause is Clause => clause !== undefined);

  return {
    from: (params.page - 1) * params.limit,
    size: params.limit,
    track_total_hits: true,
    query: textQuery(params.q),
    post_filter: { bool: { filter: all } },
    sort: sortFor(params.sort),
    _source: ['id', 'slug', 'name', 'priceCents', 'unit', 'category', 'producer'],
    aggs: {
      category: {
        filter: { bool: { filter: except('category') } },
        aggs: { values: { terms: { field: 'category', size: FACET_SIZE } } },
      },
      state: {
        filter: { bool: { filter: except('state') } },
        aggs: { values: { terms: { field: 'producer.state', size: FACET_SIZE } } },
      },
      price: {
        filter: { bool: { filter: except('price') } },
        aggs: { values: { range: { field: 'priceCents', ranges: [...PRICE_RANGES] } } },
      },
    },
  };
}

function textQuery(q: string | undefined): Clause {
  if (!q) return { match_all: {} };
  return {
    bool: {
      must: {
        multi_match: {
          query: q,
          fields: ['name^3', 'producer.name^2', 'description'],
          operator: 'and',
          // Aceita um erro de digitação em palavras maiores ("qeijo" acha "queijo").
          fuzziness: 'AUTO',
        },
      },
      // Frase exata no nome sobe para o topo.
      should: { match_phrase: { name: { query: q, boost: 5 } } },
    },
  };
}

function priceFilter(keys: readonly string[]): Clause {
  const ranges = PRICE_RANGES.filter((r) => keys.includes(r.key)).map((r) => ({
    range: {
      priceCents: {
        ...('from' in r ? { gte: r.from } : {}),
        ...('to' in r ? { lt: r.to } : {}),
      },
    },
  }));
  return { bool: { should: ranges, minimum_should_match: 1 } };
}

function sortFor(sort: SearchParams['sort']): Clause[] {
  switch (sort) {
    case 'price_asc':
      return [{ priceCents: 'asc' }, { 'name.raw': 'asc' }];
    case 'price_desc':
      return [{ priceCents: 'desc' }, { 'name.raw': 'asc' }];
    case 'relevance':
      return [{ _score: 'desc' }, { 'name.raw': 'asc' }];
  }
}

interface Bucket {
  key: string;
  doc_count: number;
}

export interface RawSearchResponse {
  hits: { total: { value: number }; hits: Array<{ _source: SearchDocument }> };
  aggregations: Record<'category' | 'state' | 'price', { values: { buckets: Bucket[] } }>;
}

export function parseSearchResponse(body: RawSearchResponse): SearchResult {
  const facet = (name: 'category' | 'state' | 'price'): FacetValue[] =>
    body.aggregations[name].values.buckets.map((b) => ({ value: b.key, count: b.doc_count }));

  return {
    total: body.hits.total.value,
    items: body.hits.hits.map(({ _source }) => ({
      id: _source.id,
      slug: _source.slug,
      name: _source.name,
      priceCents: _source.priceCents,
      unit: _source.unit,
      category: _source.category,
      producer: _source.producer,
    })),
    facets: { category: facet('category'), state: facet('state'), price: facet('price') },
  };
}

export function buildSuggestBody(prefix: string, limit: number) {
  return {
    size: limit,
    _source: ['slug', 'name'],
    query: {
      multi_match: {
        query: prefix,
        type: 'bool_prefix',
        fields: ['name.suggest', 'name.suggest._2gram', 'name.suggest._3gram'],
      },
    },
  };
}
