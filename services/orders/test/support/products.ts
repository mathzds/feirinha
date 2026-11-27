import type { CatalogProduct } from '../../src/catalog/catalog-gateway.ts';

// Ids no formato do catalog (ObjectId), para os testes não dependerem de um formato inventado.
export const queijo: CatalogProduct = {
  id: '6b09bd3378fcc04552d00c6e',
  name: 'Queijo Minas meia cura',
  priceCents: 4200,
};

export const mel: CatalogProduct = {
  id: '6b09bd3378fcc04552d00c6f',
  name: 'Mel silvestre',
  priceCents: 3500,
};

export const catalogProducts: readonly CatalogProduct[] = [queijo, mel];
