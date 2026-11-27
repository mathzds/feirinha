export interface CatalogProduct {
  id: string;
  name: string;
  priceCents: number;
}

/**
 * O que o orders precisa saber do catálogo para fechar um pedido.
 * A implementação de produção é o client HTTP do catalog-service (http-catalog-gateway.ts);
 * os testes usam uma em memória. O módulo de pedidos não sabe qual está rodando.
 */
export interface CatalogGateway {
  /** Produtos que existem e estão à venda. Ids desconhecidos simplesmente não aparecem no Map. */
  findByIds(ids: readonly string[]): Promise<Map<string, CatalogProduct>>;
}
