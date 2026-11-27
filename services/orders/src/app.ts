import { createService, type Logger } from '@feirinha/service-kit';
import type { DataSource } from 'typeorm';
import type { CatalogGateway } from './catalog/catalog-gateway.ts';
import type { IdempotencyStore } from './idempotency/idempotency.ts';
import { ordersRoutes } from './modules/orders/orders.routes.ts';
import { createOrdersService } from './modules/orders/orders.service.ts';
import { createTypeOrmOrdersRepository } from './modules/orders/typeorm-orders.repository.ts';

export interface AppDeps {
  dataSource: DataSource;
  catalog: CatalogGateway;
  idempotency?: IdempotencyStore;
  logger?: Logger;
  logLevel?: string;
}

/**
 * Monta a aplicação sem dar listen. Os testes usam app.inject() direto, sem porta de rede.
 * Quem cria e inicializa o DataSource é quem fecha (server.ts ou o teste).
 */
export function buildApp({ dataSource, catalog, idempotency, logger, logLevel }: AppDeps) {
  const app = createService({
    name: 'orders',
    logger,
    logLevel,
    healthChecks: {
      postgres: () => dataSource.query('SELECT 1'),
    },
  });

  const repository = createTypeOrmOrdersRepository(dataSource);
  const service = createOrdersService({ repository, catalog });
  void app.register(ordersRoutes({ service, idempotency }));

  return app;
}
