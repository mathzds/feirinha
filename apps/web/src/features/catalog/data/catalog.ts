import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { connection } from 'next/server';
import { fetchProductBySlug, fetchProducts } from '@/lib/catalog-client';
import type { Product } from '@/types/catalog';

/**
 * Único ponto de acesso ao catálogo nas páginas. Na fase 4 passa a ler do BFF.
 *
 * O catálogo é lido na hora da requisição, nunca no build (ADR 0007): connection() tira
 * a leitura do prerender, e o 'use cache' guarda o resultado em memória por alguns minutos,
 * para não ir ao catalog a cada página. Quem chama precisa estar dentro de um <Suspense>.
 */

const HOME_PAGE_SIZE = 48;

export async function listProducts(): Promise<Product[]> {
  await connection();
  return cachedProducts();
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  await connection();
  return cachedProduct(slug);
}

async function cachedProducts(): Promise<Product[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('catalog');
  return fetchProducts(HOME_PAGE_SIZE);
}

async function cachedProduct(slug: string): Promise<Product | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag('catalog', `product:${slug}`);
  return fetchProductBySlug(slug);
}
