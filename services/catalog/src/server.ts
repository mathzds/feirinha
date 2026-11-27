import { createLogger, startService } from '@feirinha/service-kit';
import type { MongoClient } from 'mongodb';
import { buildApp } from './app.ts';
import { loadCatalogConfig } from './config.ts';
import { connectMongo } from './db/mongo.ts';

const config = loadCatalogConfig();
const logger = createLogger({ name: 'catalog', level: config.LOG_LEVEL });

let client: MongoClient;
try {
  client = await connectMongo({ url: config.MONGODB_URL, maxPoolSize: config.MONGODB_POOL_MAX });
} catch (err) {
  // Sem banco o serviço não tem o que fazer. Sai com erro e o orquestrador reinicia.
  logger.fatal({ err }, 'could not connect to mongodb');
  process.exit(1);
}

const app = buildApp({ db: client.db(config.MONGODB_DATABASE), logger });
app.addHook('onClose', () => client.close());

await startService(app, { port: config.PORT, host: config.HOST });
