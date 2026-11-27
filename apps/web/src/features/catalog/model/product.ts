import type { CartProduct } from '@/types/cart';
import type { Product, ProductCategory } from '@/types/catalog';

// Regras de apresentação do produto, sem I/O: podem rodar no servidor, no cliente e nos testes.

const categoryLabels: Record<ProductCategory, string> = {
  laticinios: 'Laticínios',
  mercearia: 'Mercearia',
  hortifruti: 'Hortifrúti',
  padaria: 'Padaria',
  bebidas: 'Bebidas',
};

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
