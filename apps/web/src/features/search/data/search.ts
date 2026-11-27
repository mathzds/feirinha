import 'server-only';
import { toCatalogParams } from '@/features/search/model';
import { searchProducts } from '@/lib/catalog-client';
import type { SearchQuery, SearchResult } from '@/types/search';

/**
 * Sem 'use cache' de propósito: cada combinação de texto e filtros é uma chave diferente,
 * quase nunca repetida, e o resultado precisa refletir o catálogo de agora.
 */
export function search(query: SearchQuery): Promise<SearchResult> {
  return searchProducts(toCatalogParams(query));
}
