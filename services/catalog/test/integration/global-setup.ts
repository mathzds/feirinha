import { MongoDBContainer } from '@testcontainers/mongodb';
import { OpenSearchContainer } from '@testcontainers/opensearch';
import { RedisContainer } from '@testcontainers/redis';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUrl: string;
    opensearchUrl: string;
    redisUrl: string;
  }
}

// Mesmas imagens do docker-compose e do CI.
export const MONGO_IMAGE = 'mongo:8.0';
export const OPENSEARCH_IMAGE = 'opensearchproject/opensearch:3.10.1';
export const REDIS_IMAGE = 'redis:8.8.4-alpine';

export default async function setup(project: TestProject) {
  const [mongo, opensearch, redis] = await Promise.all([
    new MongoDBContainer(MONGO_IMAGE).start(),
    new OpenSearchContainer(OPENSEARCH_IMAGE)
      .withSecurityEnabled(false)
      .withEnvironment({ OPENSEARCH_JAVA_OPTS: '-Xms512m -Xmx512m' })
      .start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);

  // O container do Mongo sobe como replica set de um nó. directConnection evita que o
  // client tente descobrir os membros pelo hostname interno do container.
  const mongoUrl = new URL(mongo.getConnectionString());
  mongoUrl.searchParams.set('directConnection', 'true');
  project.provide('mongoUrl', mongoUrl.toString());
  project.provide('opensearchUrl', opensearch.getHttpUrl());
  project.provide('redisUrl', redis.getConnectionUrl());

  return async () => {
    await Promise.all([mongo.stop(), opensearch.stop(), redis.stop()]);
  };
}
