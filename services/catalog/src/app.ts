import { createService, type Logger } from '@feirinha/service-kit';
import type { Db } from 'mongodb';
import { createMongoProductsRepository } from './modules/products/mongo-products.repository.ts';
import { productsRoutes } from './modules/products/products.routes.ts';
import { createProductsService } from './modules/products/products.service.ts';

export interface AppDeps {
  db: Db;
  logger?: Logger;
  logLevel?: string;
}

/**
 * Monta a aplicação sem dar listen. Os testes usam app.inject() direto, sem porta de rede.
 * Quem cria o MongoClient é quem fecha (server.ts ou o teste).
 */
export function buildApp({ db, logger, logLevel }: AppDeps) {
  const app = createService({
    name: 'catalog',
    logger,
    logLevel,
    healthChecks: {
      mongodb: () => db.command({ ping: 1 }),
    },
  });

  const service = createProductsService({ repository: createMongoProductsRepository(db) });
  void app.register(productsRoutes(service));

  return app;
}
