import { categoryLabels, products, type SeedProduct } from '@feirinha/catalog-seed';

/**
 * Único ponto de acesso ao catálogo no web. Na fase 2 as funções viram chamadas
 * ao catalog-service (e depois ao BFF) e as páginas não mudam.
 */
export type Product = SeedProduct;

export function listProducts(): readonly Product[] {
  return products;
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getCategoryLabel(product: Product): string {
  return categoryLabels[product.category];
}
