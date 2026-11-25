import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDataSource } from '../../src/db/data-source.ts';
import { migrate } from '../../src/db/migrate.ts';

// Banco vazio só para este arquivo, no mesmo container do global-setup.
const FRESH_DB = 'migrate_concurrency';

let admin: DataSource;

function urlFor(database: string): string {
  const url = new URL(inject('databaseUrl'));
  url.pathname = `/${database}`;
  return url.toString();
}

beforeAll(async () => {
  admin = await createDataSource({ url: inject('databaseUrl') }).initialize();
  await admin.query(`DROP DATABASE IF EXISTS ${FRESH_DB} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${FRESH_DB}`);
});

afterAll(async () => {
  await admin.query(`DROP DATABASE IF EXISTS ${FRESH_DB} WITH (FORCE)`);
  await admin.destroy();
});

describe('migrate', () => {
  it('é idempotente', async () => {
    await expect(migrate(admin)).resolves.toEqual([]);
  });

  it('duas réplicas migrando ao mesmo tempo não colidem', async () => {
    // Simula dois pods subindo juntos: cada um com seu DataSource, no mesmo banco vazio.
    const [a, b] = await Promise.all([
      createDataSource({ url: urlFor(FRESH_DB) }).initialize(),
      createDataSource({ url: urlFor(FRESH_DB) }).initialize(),
    ]);
    try {
      const results = await Promise.all([migrate(a), migrate(b)]);

      // Uma aplica tudo; a outra espera o lock e encontra o banco em dia.
      expect(results.map((r) => r.length).sort()).toEqual([0, 1]);
      const [table] = await a.query<{ exists: boolean }[]>(
        "SELECT to_regclass('public.orders') IS NOT NULL AS exists",
      );
      expect(table?.exists).toBe(true);
    } finally {
      await Promise.all([a.destroy(), b.destroy()]);
    }
  });
});
