import type { CartProduct } from '@/types/cart';
import type { ProductCategory, ProductSummary } from '@/types/catalog';

// Regras de apresentação do produto, sem I/O: podem rodar no servidor, no cliente e nos testes.

const categoryLabels: Record<ProductCategory, string> = {
  laticinios: 'Laticínios',
  mercearia: 'Mercearia',
  hortifruti: 'Hortifrúti',
  padaria: 'Padaria',
  bebidas: 'Bebidas',
};

export function categoryLabel(category: ProductCategory): string {
  return categoryLabels[category];
}

export function getCategoryLabel(product: Pick<ProductSummary, 'category'>): string {
  return categoryLabel(product.category);
}

export function isCategory(value: string): value is ProductCategory {
  return value in categoryLabels;
}

/** O recorte do produto que o carrinho guarda. Montado no servidor para o cliente receber só isso. */
export function toCartProduct(product: ProductSummary): CartProduct {
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    unit: product.unit,
    priceCents: product.priceCents,
  };
}
