import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { mongoUrlSchema } from './config.ts';
import { connectMongo } from './db/mongo.ts';
import { createMongoProductsRepository } from './modules/products/mongo-products.repository.ts';
import { productInputSchema } from './modules/products/products.schemas.ts';
import { seedProducts } from './seed/products.ts';

// Só insere o que falta: pode rodar a cada subida sem duplicar nem desfazer edições.
const { MONGODB_URL, MONGODB_DATABASE } = loadConfig(
  z.object({ MONGODB_URL: mongoUrlSchema, MONGODB_DATABASE: z.string().default('catalog') }),
);
const client = await connectMongo({ url: MONGODB_URL, maxPoolSize: 1 });

try {
  const repository = createMongoProductsRepository(client.db(MONGODB_DATABASE));
  for (const product of seedProducts) {
    // O seed passa pela mesma validação da API.
    await repository.insertIfMissing(productInputSchema.parse(product));
  }
  console.log(`Seed checked: ${seedProducts.length} products`);
} finally {
  await client.close();
}
