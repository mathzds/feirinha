import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { mongoUrlSchema, searchEnvShape } from './config.ts';
import { connectMongo } from './db/mongo.ts';
import { createOpenSearchClient } from './db/opensearch.ts';
import { createMongoProductsRepository } from './modules/products/mongo-products.repository.ts';
import { checkConsistency } from './modules/search/search.admin.ts';

// Confere se a busca bate com o Mongo. Sai com código 1 se não bater, para virar alerta
// num CronJob. Ver docs/incidents/0001.
const config = loadConfig(
  z.object({
    MONGODB_URL: mongoUrlSchema,
    MONGODB_DATABASE: z.string().default('catalog'),
    ...searchEnvShape,
  }),
);
const mongo = await connectMongo({ url: config.MONGODB_URL, maxPoolSize: 1 });
const opensearch = createOpenSearchClient(config.OPENSEARCH_URL);

try {
  const repository = createMongoProductsRepository(mongo.db(config.MONGODB_DATABASE));
  const report = await checkConsistency(
    opensearch,
    config.SEARCH_INDEX,
    repository.iterateActive(),
  );
  const drift = report.missing.length + report.stale.length + report.orphaned.length;
  console.log(
    JSON.stringify({
      msg: drift === 0 ? 'search is consistent' : 'search drift detected',
      drift,
      ...report,
    }),
  );
  process.exitCode = drift === 0 ? 0 : 1;
} finally {
  await Promise.all([mongo.close(), opensearch.close()]);
}
