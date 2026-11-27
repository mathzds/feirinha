import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { mongoUrlSchema, searchEnvShape } from './config.ts';
import { ensureIndexes } from './db/indexes.ts';
import { connectMongo } from './db/mongo.ts';
import { createOpenSearchClient } from './db/opensearch.ts';
import { ensureSearchIndex } from './modules/search/search.admin.ts';

// "Migrar" o catalog é garantir os índices do Mongo e o índice de busca.
// Roda como Job antes do deploy, igual ao orders.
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
  const indexes = await ensureIndexes(mongo.db(config.MONGODB_DATABASE));
  console.log(`Mongo indexes in place: ${indexes.join(', ')}`);
  const search = await ensureSearchIndex(opensearch, config.SEARCH_INDEX);
  console.log(
    search.created
      ? `Search index created: ${search.indices.join(', ')}`
      : `Search index in place: ${search.indices.join(', ')}`,
  );
} finally {
  await Promise.all([mongo.close(), opensearch.close()]);
}
