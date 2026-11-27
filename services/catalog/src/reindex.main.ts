import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { mongoUrlSchema, searchEnvShape } from './config.ts';
import { connectMongo } from './db/mongo.ts';
import { createOpenSearchClient } from './db/opensearch.ts';
import { createMongoProductsRepository } from './modules/products/mongo-products.repository.ts';
import { reindexAll } from './modules/search/search.admin.ts';

// Refaz o índice de busca a partir do Mongo, sem derrubar a busca. É a recuperação
// quando o dual-write deixa a busca desatualizada (ADR 0008).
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
  const result = await reindexAll(opensearch, config.SEARCH_INDEX, repository.iterateActive());
  console.log(
    `Reindexed ${result.count} products into ${result.index}` +
      (result.removed.length > 0 ? `; removed ${result.removed.join(', ')}` : ''),
  );
} finally {
  await Promise.all([mongo.close(), opensearch.close()]);
}
