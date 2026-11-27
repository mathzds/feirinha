import type { ListProductsQuery, Product, ProductInput, ProductPage } from './products.types.ts';

export interface ReplaceResult {
  previous: Product;
  current: Product;
}

/**
 * Porta de persistência dos produtos. O serviço depende só desta interface;
 * a implementação com o driver do MongoDB fica em mongo-products.repository.ts.
 *
 * Leituras devolvem só produtos ativos: inativo não aparece nem pode ser comprado.
 */
export interface ProductsRepository {
  list(query: ListProductsQuery): Promise<ProductPage>;
  findBySlug(slug: string): Promise<Product | null>;
  findByIds(ids: readonly string[]): Promise<Product[]>;
  /** Lança SlugTakenError se o slug já existe. */
  create(input: ProductInput): Promise<Product>;
  /**
   * null se o id não existe. Lança SlugTakenError se o novo slug é de outro produto.
   * Devolve também como o produto era antes: quem invalida cache precisa do slug antigo.
   */
  replace(id: string, input: ProductInput): Promise<ReplaceResult | null>;
  /**
   * Cria o produto só se o slug ainda não existe. Usado pelo seed, que roda a cada
   * subida do ambiente e não pode desfazer edições feitas pela API.
   */
  insertIfMissing(input: ProductInput): Promise<void>;
  /** Todos os produtos ativos, lidos aos poucos por cursor. É a fonte da reindexação da busca. */
  iterateActive(): AsyncIterable<Product>;
}
