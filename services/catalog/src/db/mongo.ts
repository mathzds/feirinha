import { MongoClient } from 'mongodb';

export interface ConnectMongoOptions {
  url: string;
  maxPoolSize?: number;
}

/**
 * Conecta e valida a conexão. Se o Mongo não responder em 5 s, falha no boot em vez
 * de deixar a primeira requisição descobrir.
 */
export async function connectMongo({
  url,
  maxPoolSize = 10,
}: ConnectMongoOptions): Promise<MongoClient> {
  const client = new MongoClient(url, {
    appName: 'catalog',
    maxPoolSize,
    serverSelectionTimeoutMS: 5_000,
  });
  await client.connect();
  return client;
}
