import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';
import type { TestProject } from 'vitest/node';
import { createDataSource } from '../../src/db/data-source.ts';
import { migrate } from '../../src/db/migrate.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
  }
}

// Mesmas imagens do docker-compose e do CI.
export const POSTGRES_IMAGE = 'postgres:18-alpine';
export const REDIS_IMAGE = 'redis:8.8.4-alpine';

export default async function setup(project: TestProject) {
  const [postgres, redis] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE).start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);
  const databaseUrl = postgres.getConnectionUri();

  const dataSource = await createDataSource({ url: databaseUrl }).initialize();
  try {
    await migrate(dataSource);
  } finally {
    await dataSource.destroy();
  }

  project.provide('databaseUrl', databaseUrl);
  project.provide('redisUrl', redis.getConnectionUrl());

  return async () => {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}
