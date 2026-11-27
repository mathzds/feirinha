import type { CatalogGateway, CatalogProduct } from '../../src/catalog/catalog-gateway.ts';

/** Catálogo em memória para testes: mesma interface do client HTTP. */
export function createStaticCatalogGateway(products: readonly CatalogProduct[]): CatalogGateway {
  const byId = new Map(products.map((p) => [p.id, p]));
  return {
    findByIds(ids) {
      const found = new Map<string, CatalogProduct>();
      for (const id of ids) {
        const product = byId.get(id);
        if (product) found.set(id, product);
      }
      return Promise.resolve(found);
    },
  };
}
