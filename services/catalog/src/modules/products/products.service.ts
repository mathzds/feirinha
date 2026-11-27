import type { Logger } from '@feirinha/service-kit';
import type { SearchIndex } from '../search/search.types.ts';
import { ProductNotFoundError } from './products.errors.ts';
import type { ProductsRepository } from './products.repository.ts';
import type { ListProductsQuery, Product, ProductInput, ProductPage } from './products.types.ts';

export interface ProductsServiceDeps {
  repository: ProductsRepository;
  search: SearchIndex;
  logger: Logger;
}

export function createProductsService({ repository, search, logger }: ProductsServiceDeps) {
  /**
   * DUAL-WRITE PROPOSITAL (ADR 0008). O Mongo já gravou quando isto roda. Se o OpenSearch
   * falhar aqui, a escrita responde sucesso mesmo assim e a busca fica desatualizada até a
   * próxima reindexação (pnpm search:reindex). Não há como gravar nos dois de forma atômica;
   * é o problema que o Outbox resolve na fase 3.
   */
  async function syncSearch(product: Product): Promise<void> {
    try {
      await search.sync(product);
    } catch (err) {
      logger.error(
        { err, productId: product.id, slug: product.slug },
        'search sync failed: product is out of date in search until the next reindex',
      );
    }
  }

  return {
    list(query: ListProductsQuery): Promise<ProductPage> {
      return repository.list(query);
    },

    async getBySlug(slug: string): Promise<Product> {
      const product = await repository.findBySlug(slug);
      if (!product) throw new ProductNotFoundError(slug);
      return product;
    },

    /** Usado por quem precisa de vários produtos de uma vez, como o orders ao precificar. */
    lookup(ids: readonly string[]): Promise<Product[]> {
      return repository.findByIds([...new Set(ids)]);
    },

    async create(input: ProductInput): Promise<Product> {
      const product = await repository.create(input);
      await syncSearch(product);
      return product;
    },

    async replace(id: string, input: ProductInput): Promise<Product> {
      const result = await repository.replace(id, input);
      if (!result) throw new ProductNotFoundError(id);
      await syncSearch(result.current);
      return result.current;
    },
  };
}

export type ProductsService = ReturnType<typeof createProductsService>;
