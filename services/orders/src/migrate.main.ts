import { loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';
import { migrate } from './db/migrate.ts';
import { createPool } from './db/pool.ts';

// Entrypoint separado: no Kubernetes roda como Job antes do deploy, não no boot da API.
const { DATABASE_URL } = loadConfig(z.object({ DATABASE_URL: z.url() }));
const pool = createPool(DATABASE_URL, 1);

try {
  const applied = await migrate(pool);
  console.log(
    applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'Database is up to date',
  );
} finally {
  await pool.end();
}
