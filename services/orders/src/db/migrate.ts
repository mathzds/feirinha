import type { DataSource } from 'typeorm';

// Chave arbitrária, só precisa ser a mesma em todas as réplicas.
const MIGRATION_LOCK_KEY = 72_710_001;

/**
 * Aplica as migrations pendentes, cada uma na sua própria transação.
 *
 * O TypeORM não impede duas réplicas de migrarem ao mesmo tempo: as duas tentariam criar
 * a tabela de controle e as mesmas tabelas. O advisory lock, segurado por uma conexão
 * separada durante toda a execução, serializa isso. Por isso o pool precisa de pelo
 * menos 2 conexões.
 *
 * Retorna os nomes das migrations aplicadas nesta execução.
 */
export async function migrate(dataSource: DataSource): Promise<string[]> {
  const lock = dataSource.createQueryRunner();
  await lock.connect();
  try {
    await lock.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);
    const applied = await dataSource.runMigrations({ transaction: 'each' });
    return applied.map((migration) => migration.name);
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY]).catch(() => undefined);
    await lock.release();
  }
}
