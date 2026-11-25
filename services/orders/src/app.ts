import { createService } from '@feirinha/service-kit';
import type pg from 'pg';
import type { CatalogGateway } from './catalog/catalog-gateway.ts';
import { createPgOrdersRepository } from './modules/orders/orders.repository.ts';
import { ordersRoutes } from './modules/orders/orders.routes.ts';
import { createOrdersService } from './modules/orders/orders.service.ts';

export interface AppDeps {
  pool: pg.Pool;
  catalog: CatalogGateway;
  logLevel?: string;
}

/**
 * Monta a aplicação sem dar listen. Os testes usam app.inject() direto,
 * sem porta de rede. Quem cria o pool é quem fecha (server.ts ou o teste).
 */
export function buildApp({ pool, catalog, logLevel }: AppDeps) {
  const app = createService({
    name: 'orders',
    logLevel,
    healthChecks: {
      postgres: () => pool.query('SELECT 1'),
    },
  });

  const repository = createPgOrdersRepository(pool);
  const service = createOrdersService({ repository, catalog });
  void app.register(ordersRoutes(service));

  return app;
}
