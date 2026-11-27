import type { Category, Product } from '../products/products.types.ts';

/** O que a busca devolve de cada produto: o suficiente para um card, sem descrição nem atributos. */
export type ProductSummary = Pick<
  Product,
  'id' | 'slug' | 'name' | 'priceCents' | 'unit' | 'category' | 'producer'
>;

/** Faixas de preço fixas, em centavos. A chave vai na URL: ?price=2000-4000. */
export const PRICE_RANGES = [
  { key: '0-2000', to: 2000 },
  { key: '2000-4000', from: 2000, to: 4000 },
  { key: '4000-6000', from: 4000, to: 6000 },
  { key: '6000-', from: 6000 },
] as const;

export type PriceRangeKey = (typeof PRICE_RANGES)[number]['key'];

export type SearchSort = 'relevance' | 'price_asc' | 'price_desc';

export interface SearchParams {
  q?: string;
  categories: Category[];
  states: string[];
  prices: PriceRangeKey[];
  sort: SearchSort;
  page: number;
  limit: number;
}

export interface FacetValue {
  value: string;
  count: number;
}

export interface SearchResult {
  total: number;
  items: ProductSummary[];
  facets: {
    category: FacetValue[];
    state: FacetValue[];
    price: FacetValue[];
  };
}

/**
 * Porta do índice de busca. O serviço de produtos e as rotas dependem só disto;
 * a implementação com OpenSearch fica em opensearch-search-index.ts.
 */
export interface SearchIndex {
  /** Indexa o produto se ativo, remove do índice se inativo. */
  sync(product: Product): Promise<void>;
  search(params: SearchParams): Promise<SearchResult>;
  suggest(prefix: string, limit: number): Promise<Array<Pick<ProductSummary, 'slug' | 'name'>>>;
}
