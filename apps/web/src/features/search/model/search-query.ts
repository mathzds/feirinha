import { isCategory } from '@/features/catalog/model';
import type { PriceRangeKey, SearchQuery, SearchSort } from '@/types/search';

// Leitura e escrita da busca na URL de /busca. Funções puras, sem I/O.

type RawParams = Record<string, string | string[] | undefined>;

export const RESULTS_PER_PAGE = 24;

export const priceLabels: Record<PriceRangeKey, string> = {
  '0-2000': 'Até R$ 20',
  '2000-4000': 'R$ 20 a R$ 40',
  '4000-6000': 'R$ 40 a R$ 60',
  '6000-': 'Acima de R$ 60',
};

export const sortLabels: Record<SearchSort, string> = {
  relevance: 'Mais relevantes',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
};

const isPrice = (value: string): value is PriceRangeKey => value in priceLabels;
const isSort = (value: string): value is SearchSort => value in sortLabels;

const all = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined): string | undefined => all(value)[0];
const unique = <T>(values: T[]): T[] => [...new Set(values)];

/**
 * Converte os parâmetros da URL numa busca válida. O que vier inválido é descartado em
 * silêncio: um link velho ou editado à mão ainda abre uma página, em vez de um erro.
 */
export function parseSearchQuery(params: RawParams): SearchQuery {
  const q = first(params.q)?.trim().slice(0, 100);
  const page = Number(first(params.page));
  const sort = first(params.sort) ?? '';

  return {
    q: q || undefined,
    categories: unique(all(params.category).filter(isCategory)).slice(0, 5),
    states: unique(all(params.state).filter((s) => /^[A-Z]{2}$/.test(s))).slice(0, 27),
    prices: unique(all(params.price).filter(isPrice)),
    sort: isSort(sort) ? sort : 'relevance',
    page: Number.isInteger(page) && page >= 1 && page <= 100 ? page : 1,
  };
}

function toParams(query: SearchQuery, { forCatalog }: { forCatalog: boolean }): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  for (const c of query.categories) params.append('category', c);
  for (const s of query.states) params.append('state', s);
  for (const p of query.prices) params.append('price', p);
  // Valores padrão ficam fora da URL do site; o catalog recebe tudo explícito.
  if (forCatalog || query.sort !== 'relevance') params.set('sort', query.sort);
  if (forCatalog || query.page !== 1) params.set('page', String(query.page));
  if (forCatalog) params.set('limit', String(RESULTS_PER_PAGE));
  return params;
}

export function toCatalogParams(query: SearchQuery): URLSearchParams {
  return toParams(query, { forCatalog: true });
}

/** Link para /busca com a busca alterada. Mudar filtro ou ordem volta para a página 1. */
export function searchHref(query: SearchQuery, changes: Partial<SearchQuery>): string {
  const next = { ...query, page: 1, ...changes };
  const qs = toParams(next, { forCatalog: false }).toString();
  return qs ? `/busca?${qs}` : '/busca';
}

type FacetKey = 'categories' | 'states' | 'prices';

/** Liga ou desliga um valor de faceta. */
export function toggleFacet<K extends FacetKey>(
  query: SearchQuery,
  key: K,
  value: SearchQuery[K][number],
): Partial<SearchQuery> {
  const current = query[key] as string[];
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  return { [key]: next };
}
