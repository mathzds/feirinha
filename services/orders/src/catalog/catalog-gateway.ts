export interface CatalogProduct {
  id: string;
  name: string;
  priceCents: number;
}

/**
 * O que o orders precisa saber do catálogo para fechar um pedido.
 * Na fase 1 é estático; na fase 2 vira um client HTTP do catalog-service
 * e nada no módulo de pedidos muda.
 */
export interface CatalogGateway {
  findByIds(ids: readonly string[]): Promise<Map<string, CatalogProduct>>;
}

export function createStaticCatalogGateway(products: readonly CatalogProduct[]): CatalogGateway {
  const byId = new Map(
    products.map((p) => [p.id, { id: p.id, name: p.name, priceCents: p.priceCents }]),
  );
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
