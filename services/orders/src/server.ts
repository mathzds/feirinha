import { products } from '@feirinha/catalog-seed';
import { startService } from '@feirinha/service-kit';
import { buildApp } from './app.ts';
import { createStaticCatalogGateway } from './catalog/catalog-gateway.ts';
import { loadOrdersConfig } from './config.ts';
import { createPool } from './db/pool.ts';

const config = loadOrdersConfig();
const pool = createPool(config.DATABASE_URL, config.DATABASE_POOL_MAX);

const app = buildApp({
  pool,
  catalog: createStaticCatalogGateway(products),
  logLevel: config.LOG_LEVEL,
});

// Conexão ociosa que cai (restart do Postgres, failover) emite 'error' no pool.
// Sem listener, isso derruba o processo.
pool.on('error', (err) => app.log.error({ err }, 'idle postgres client error'));
app.addHook('onClose', () => pool.end());

await startService(app, { port: config.PORT, host: config.HOST });
