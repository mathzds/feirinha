import type { Logger, Redis } from '@feirinha/service-kit';
import type { ProductsRepository } from './products.repository.ts';
import type { Product } from './products.types.ts';

/** Produto encontrado fica 5 minutos; "não existe" fica 30 segundos. */
const PRODUCT_TTL_S = 300;
const MISSING_TTL_S = 30;

const slugKey = (slug: string) => `catalog:product:slug:${slug}`;
const idKey = (id: string) => `catalog:product:id:${id}`;

// ±10% no TTL: chaves gravadas juntas não expiram todas no mesmo segundo.
const jitter = (seconds: number) => Math.round(seconds * (0.9 + Math.random() * 0.2));

// Omit distributivo: aplica em cada variante da união, sem perder o vínculo
// entre category e attributes.
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** Como o produto fica no Redis: JSON, com as datas em texto. */
type CachedProduct = DistributiveOmit<Product, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};

const revive = (cached: CachedProduct): Product => ({
  ...cached,
  createdAt: new Date(cached.createdAt),
  updatedAt: new Date(cached.updatedAt),
});

export interface CacheDeps {
  redis: Redis;
  logger: Logger;
}

/**
 * Cache-aside na frente do repositório, com a mesma interface: o serviço não sabe que
 * o cache existe. Lê do Redis; se não tiver, lê do Mongo e guarda. Toda escrita grava no
 * Mongo e depois apaga as chaves afetadas.
 *
 * O Redis é otimização: se um comando falhar, a leitura vai direto ao Mongo e a requisição
 * segue normalmente. A queda é logada uma vez pelo client (createRedis).
 *
 * Por que cachear o "não existe": o proxy do web faz HEAD em qualquer slug que alguém
 * digitar na URL. Sem isso, cada slug inventado viraria uma consulta ao Mongo.
 */
export function createCachedProductsRepository(
  inner: ProductsRepository,
  { redis, logger }: CacheDeps,
): ProductsRepository {
  async function attempt<T>(operation: () => Promise<T>): Promise<T | undefined> {
    try {
      return await operation();
    } catch (err) {
      logger.debug({ err }, 'cache operation failed');
      return undefined;
    }
  }

  const invalidate = (keys: string[]) => attempt(() => redis.del(keys));

  return {
    list: (query) => inner.list(query),
    iterateActive: () => inner.iterateActive(),

    async findBySlug(slug) {
      const cached = await attempt(() => redis.get(slugKey(slug)));
      if (typeof cached === 'string') {
        const parsed = JSON.parse(cached) as CachedProduct | null;
        return parsed && revive(parsed);
      }

      const product = await inner.findBySlug(slug);
      await attempt(() =>
        redis.set(slugKey(slug), JSON.stringify(product), {
          expiration: { type: 'EX', value: product ? jitter(PRODUCT_TTL_S) : MISSING_TTL_S },
        }),
      );
      return product;
    },

    async findByIds(ids) {
      if (ids.length === 0) return [];
      const cached = (await attempt(() => redis.mGet(ids.map(idKey)))) ?? [];

      const hits: Product[] = [];
      const missing: string[] = [];
      ids.forEach((id, index) => {
        const value = cached[index];
        if (typeof value === 'string') hits.push(revive(JSON.parse(value) as CachedProduct));
        else missing.push(id);
      });
      if (missing.length === 0) return hits;

      const fetched = await inner.findByIds(missing);
      if (fetched.length > 0) {
        await attempt(async () => {
          const batch = redis.multi();
          for (const product of fetched) {
            batch.set(idKey(product.id), JSON.stringify(product), {
              expiration: { type: 'EX', value: jitter(PRODUCT_TTL_S) },
            });
          }
          await batch.exec();
        });
      }
      return [...hits, ...fetched];
    },

    async create(input) {
      const product = await inner.create(input);
      // Pode haver um "não existe" guardado para esse slug.
      await invalidate([slugKey(product.slug)]);
      return product;
    },

    async replace(id, input) {
      const result = await inner.replace(id, input);
      if (result) {
        await invalidate([idKey(id), slugKey(result.previous.slug), slugKey(result.current.slug)]);
      }
      return result;
    },

    async insertIfMissing(input) {
      await inner.insertIfMissing(input);
      await invalidate([slugKey(input.slug)]);
    },
  };
}
