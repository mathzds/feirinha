import pg from 'pg';

export type Pool = pg.Pool;

export function createPool(connectionString: string, max = 10): pg.Pool {
  return new pg.Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    // Sem isso, uma requisição espera para sempre por conexão quando o pool esgota.
    connectionTimeoutMillis: 5_000,
  });
}
