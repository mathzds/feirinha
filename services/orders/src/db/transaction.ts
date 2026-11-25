import type pg from 'pg';

/**
 * Roda `fn` numa transação. Na fase 3 o Outbox entra aqui: o evento é gravado
 * na mesma transação do pedido, então ou os dois existem ou nenhum existe.
 */
export async function withTransaction<T>(
  pool: pg.Pool,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
