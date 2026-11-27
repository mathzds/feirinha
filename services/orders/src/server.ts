import { createLogger, startService } from '@feirinha/service-kit';
import { buildApp } from './app.ts';
import { createHttpCatalogGateway } from './catalog/http-catalog-gateway.ts';
import { loadOrdersConfig } from './config.ts';
import { createDataSource } from './db/data-source.ts';

const config = loadOrdersConfig();
// Um logger só para o Fastify e para o TypeORM: mesmos campos, mesmo destino.
const logger = createLogger({ name: 'orders', level: config.LOG_LEVEL });

const dataSource = createDataSource({
  url: config.DATABASE_URL,
  poolSize: config.DATABASE_POOL_MAX,
  logger,
});

try {
  await dataSource.initialize();
} catch (err) {
  // Sem banco o serviço não tem o que fazer. Sai com erro e o orquestrador reinicia.
  logger.fatal({ err }, 'could not connect to postgres');
  process.exit(1);
}

const app = buildApp({
  dataSource,
  catalog: createHttpCatalogGateway({ baseUrl: config.CATALOG_URL }),
  logger,
});
app.addHook('onClose', () => dataSource.destroy());

await startService(app, { port: config.PORT, host: config.HOST });
