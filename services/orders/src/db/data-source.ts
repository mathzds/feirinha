import type { Logger } from '@feirinha/service-kit';
import { DataSource } from 'typeorm';
import { OrderItemSchema, OrderSchema } from '../modules/orders/orders.entities.ts';
import { CreateOrders1795641705000 } from './migrations/1795641705000-CreateOrders.ts';
import { createTypeOrmLogger } from './typeorm-logger.ts';

export interface CreateDataSourceOptions {
  url: string;
  poolSize?: number;
  /** Sem logger, o TypeORM fica em silêncio (CLI de migration e testes). */
  logger?: Logger;
}

/** Query acima disso vira warning no log. */
const SLOW_QUERY_MS = 500;

export function createDataSource({
  url,
  poolSize = 10,
  logger,
}: CreateDataSourceOptions): DataSource {
  return new DataSource({
    type: 'postgres',
    url,
    applicationName: 'orders',
    poolSize,
    // Sem isso, uma requisição espera para sempre por conexão quando o pool esgota.
    connectTimeoutMS: 5_000,
    extra: { idleTimeoutMillis: 30_000 },
    entities: [OrderSchema, OrderItemSchema],
    // Lista explícita em vez de glob: o que roda é o que está aqui, sem depender do disco.
    migrations: [CreateOrders1795641705000],
    migrationsTransactionMode: 'each',
    // O schema só muda por migration revisada, nunca sincronizado a partir das entidades.
    synchronize: false,
    maxQueryExecutionTime: SLOW_QUERY_MS,
    logger: logger ? createTypeOrmLogger(logger) : undefined,
    // Conexão ociosa que cai (restart do Postgres, failover) emite 'error' no pool.
    poolErrorHandler: (err: unknown) => logger?.error({ err }, 'idle postgres client error'),
  });
}
