import type { Db } from 'mongodb';
import { productsCollection } from '../modules/products/mongo-products.repository.ts';

/**
 * Índices do catálogo. createIndexes é idempotente: rodar de novo com a mesma
 * definição não faz nada, então dá para rodar a cada deploy.
 */
export async function ensureIndexes(db: Db): Promise<string[]> {
  return productsCollection(db).createIndexes([
    // Garante slug único e atende GET /products/:slug.
    { key: { slug: 1 }, name: 'slug_unique', unique: true },
    // Listagem paginada, com e sem filtro de categoria.
    { key: { active: 1, _id: 1 }, name: 'listing' },
    { key: { active: 1, category: 1, _id: 1 }, name: 'listing_by_category' },
  ]);
}
