import 'server-only';
import type { Product } from '@/types/catalog';
import type { SearchResult, Suggestion } from '@/types/search';
import { serviceUrl } from './service-url';

/**
 * Client HTTP do catalog-service, só usado no servidor do Next. Não faz cache:
 * quem precisa de cache (as páginas) usa @/features/catalog/data.
 */

const TIMEOUT_MS = 3_000;
const EXISTS_TIMEOUT_MS = 1_000;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const catalogUrl = () => serviceUrl('CATALOG_URL', 'http://localhost:3002');

export class CatalogApiError extends Error {
  override name = 'CatalogApiError';
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function get(path: string): Promise<Response> {
  const res = await fetch(`${catalogUrl()}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok && res.status !== 404) {
    throw new CatalogApiError(res.status, `catalog GET ${path} failed with ${res.status}`);
  }
  return res;
}

export async function fetchProducts(limit: number): Promise<Product[]> {
  const res = await get(`/products?limit=${limit}`);
  return ((await res.json()) as { items: Product[] }).items;
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const res = await get(`/products/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  return (await res.json()) as Product;
}

/**
 * Checagem barata para o proxy: HEAD pelo slug, sem corpo.
 *
 * Só responde false quando o catalog confirma que o produto não existe. Se o catalog
 * estiver fora ou lento, deixa a página seguir e mostrar o erro.
 */
export async function productExists(slug: string): Promise<boolean> {
  if (slug.length > 80 || !SLUG_PATTERN.test(slug)) return false;
  try {
    const res = await fetch(`${catalogUrl()}/products/${slug}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(EXISTS_TIMEOUT_MS),
    });
    return res.status !== 404;
  } catch {
    return true;
  }
}

/** Repassa a busca para o catalog. A querystring já foi validada por quem chama. */
export async function searchProducts(query: URLSearchParams): Promise<SearchResult> {
  const res = await get(`/search?${query.toString()}`);
  return (await res.json()) as SearchResult;
}

export async function suggestProducts(prefix: string): Promise<Suggestion[]> {
  const res = await get(`/search/suggest?${new URLSearchParams({ q: prefix, limit: '6' })}`);
  return ((await res.json()) as { items: Suggestion[] }).items;
}
