import type { z } from 'zod';
import type { categorySchema, productInputSchema } from './products.schemas.ts';

// Os tipos saem dos schemas: a validação e o tipo nunca divergem.
export type Category = z.output<typeof categorySchema>;
export type ProductInput = z.output<typeof productInputSchema>;

export type Product = ProductInput & {
  id: string;
  createdAt: Date;
  updatedAt: Date;
};

export interface ListProductsQuery {
  category?: Category;
  cursor?: string;
  limit: number;
}

export interface ProductPage {
  items: Product[];
  nextCursor: string | null;
}
