import { createLogger, createRedis, startService } from '@feirinha/service-kit';
import type { MongoClient } from 'mongodb';
import { buildApp } from './app.ts';
import { loadCatalogConfig } from './config.ts';
import { connectMongo } from './db/mongo.ts';
import { createOpenSearchClient } from './db/opensearch.ts';
import { createOpenSearchIndex } from './modules/search/opensearch-search-index.ts';

const config = loadCatalogConfig();
const logger = createLogger({ name: 'catalog', level: config.LOG_LEVEL });

let mongo: MongoClient;
try {
  mongo = await connectMongo({ url: config.MONGODB_URL, maxPoolSize: config.MONGODB_POOL_MAX });
} catch (err) {
  // Sem Mongo o serviço não tem o que fazer. Sai com erro e o orquestrador reinicia.
  logger.fatal({ err }, 'could not connect to mongodb');
  process.exit(1);
}

// O OpenSearch não é crítico: sem ele, só a busca fica fora. O serviço sobe mesmo assim.
const opensearch = createOpenSearchClient(config.OPENSEARCH_URL);
opensearch.ping().catch((err: unknown) => logger.warn({ err }, 'opensearch unreachable at boot'));

// O Redis também não é crítico: sem ele, as leituras vão direto ao Mongo.
const redis = createRedis({ url: config.REDIS_URL, logger });

const app = buildApp({
  db: mongo.db(config.MONGODB_DATABASE),
  search: createOpenSearchIndex({ client: opensearch, alias: config.SEARCH_INDEX }),
  redis,
  logger,
});
app.addHook('onClose', async () => {
  await Promise.all([mongo.close(), opensearch.close(), redis.close()]);
});

await startService(app, { port: config.PORT, host: config.HOST });
