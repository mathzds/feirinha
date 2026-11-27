import { createService, type Logger, type Redis } from '@feirinha/service-kit';
import type { Db } from 'mongodb';
import { createCachedProductsRepository } from './modules/products/cached-products.repository.ts';
import { createMongoProductsRepository } from './modules/products/mongo-products.repository.ts';
import { productsRoutes } from './modules/products/products.routes.ts';
import { createProductsService } from './modules/products/products.service.ts';
import { searchRoutes } from './modules/search/search.routes.ts';
import type { SearchIndex } from './modules/search/search.types.ts';

export interface AppDeps {
  db: Db;
  search: SearchIndex;
  /** Opcional: sem Redis, as leituras vão direto ao Mongo. */
  redis?: Redis;
  logger?: Logger;
  logLevel?: string;
}

/**
 * Monta a aplicação sem dar listen. Os testes usam app.inject() direto, sem porta de rede.
 * Quem cria os clients do Mongo e do OpenSearch é quem fecha (server.ts ou o teste).
 */
export function buildApp({ db, search, redis, logger, logLevel }: AppDeps) {
  const app = createService({
    name: 'catalog',
    logger,
    logLevel,
    // Só o Mongo entra no readiness. Com o OpenSearch ou o Redis fora, produtos e lookup continuam
    // funcionando; tirar o catalog do balanceamento por isso derrubaria o checkout junto.
    healthChecks: {
      mongodb: () => db.command({ ping: 1 }),
    },
  });

  const mongoRepository = createMongoProductsRepository(db);
  const repository = redis
    ? createCachedProductsRepository(mongoRepository, { redis, logger: app.log })
    : mongoRepository;

  const service = createProductsService({
    repository,
    search,
    logger: app.log,
  });
  void app.register(productsRoutes(service));
  void app.register(searchRoutes(search));

  return app;
}
