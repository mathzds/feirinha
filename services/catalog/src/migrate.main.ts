import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { mongoUrlSchema } from './config.ts';
import { ensureIndexes } from './db/indexes.ts';
import { connectMongo } from './db/mongo.ts';

// No Mongo, "migrar" hoje é garantir os índices. Roda como Job antes do deploy, igual ao orders.
const { MONGODB_URL, MONGODB_DATABASE } = loadConfig(
  z.object({ MONGODB_URL: mongoUrlSchema, MONGODB_DATABASE: z.string().default('catalog') }),
);
const client = await connectMongo({ url: MONGODB_URL, maxPoolSize: 1 });

try {
  const indexes = await ensureIndexes(client.db(MONGODB_DATABASE));
  console.log(`Indexes in place: ${indexes.join(', ')}`);
} finally {
  await client.close();
}
