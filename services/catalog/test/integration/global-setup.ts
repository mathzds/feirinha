import { MongoDBContainer } from '@testcontainers/mongodb';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUrl: string;
  }
}

// Mesma imagem do docker-compose e do CI.
export const MONGO_IMAGE = 'mongo:8.0';

export default async function setup(project: TestProject) {
  const container = await new MongoDBContainer(MONGO_IMAGE).start();

  // O container sobe como replica set de um nó. directConnection evita que o client
  // tente descobrir os membros pelo hostname interno do container.
  const url = new URL(container.getConnectionString());
  url.searchParams.set('directConnection', 'true');
  project.provide('mongoUrl', url.toString());

  return async () => {
    await container.stop();
  };
}
