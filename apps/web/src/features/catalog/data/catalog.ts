import { categoryLabels, products } from '@feirinha/catalog-seed';
import type { CartProduct } from '@/types/cart';
import type { Product } from '@/types/catalog';

/**
 * Único ponto de acesso ao catálogo no web. Na fase 2 as funções viram chamadas
 * ao catalog-service (e depois ao BFF) e as páginas não mudam.
 *
 * É aqui que os dados da fonte encontram o tipo Product do web: se o formato
 * da fonte divergir, o erro de compilação aparece neste arquivo.
 */
export function listProducts(): readonly Product[] {
  return products;
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getCategoryLabel(product: Product): string {
  return categoryLabels[product.category];
}

/** O recorte do produto que o carrinho guarda. Montado no servidor para o cliente receber só isso. */
export function toCartProduct(product: Product): CartProduct {
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    unit: product.unit,
    priceCents: product.priceCents,
  };
}
