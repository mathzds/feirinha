import type { ProductCategory, ProductSummary } from './catalog';

/** Contrato do GET /search do catalog-service. */

export type PriceRangeKey = '0-2000' | '2000-4000' | '4000-6000' | '6000-';

export type SearchSort = 'relevance' | 'price_asc' | 'price_desc';

/** A busca como ela aparece na URL de /busca, já validada. */
export interface SearchQuery {
  q?: string;
  categories: ProductCategory[];
  states: string[];
  prices: PriceRangeKey[];
  sort: SearchSort;
  page: number;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface SearchResult {
  total: number;
  page: number;
  limit: number;
  items: ProductSummary[];
  facets: {
    category: FacetValue[];
    state: FacetValue[];
    price: FacetValue[];
  };
}

export interface Suggestion {
  slug: string;
  name: string;
}
