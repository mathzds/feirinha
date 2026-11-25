import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { createDataSource } from './db/data-source.ts';
import { migrate } from './db/migrate.ts';

// Entrypoint separado: no Kubernetes roda como Job antes do deploy, não no boot da API.
const { DATABASE_URL } = loadConfig(z.object({ DATABASE_URL: z.url() }));
// 2 conexões: uma segura o advisory lock, a outra roda as migrations.
const dataSource = await createDataSource({ url: DATABASE_URL, poolSize: 2 }).initialize();

try {
  const applied = await migrate(dataSource);
  console.log(
    applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'Database is up to date',
  );
} finally {
  await dataSource.destroy();
}
