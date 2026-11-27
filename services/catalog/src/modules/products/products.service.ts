import { ProductNotFoundError } from './products.errors.ts';
import type { ProductsRepository } from './products.repository.ts';
import type { ListProductsQuery, Product, ProductInput, ProductPage } from './products.types.ts';

export interface ProductsServiceDeps {
  repository: ProductsRepository;
}

export function createProductsService({ repository }: ProductsServiceDeps) {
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

    create(input: ProductInput): Promise<Product> {
      return repository.create(input);
    },

    async replace(id: string, input: ProductInput): Promise<Product> {
      const product = await repository.replace(id, input);
      if (!product) throw new ProductNotFoundError(id);
      return product;
    },
  };
}

export type ProductsService = ReturnType<typeof createProductsService>;
