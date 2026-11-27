import { createClient } from 'redis';
import type { Logger } from './logger.ts';

export interface RedisOptions {
  url: string;
  logger: Logger;
  /** Tempo máximo esperando o comando sair. Cache lento é pior que cache nenhum. */
  commandTimeoutMs?: number;
}

/**
 * Client Redis para usos em que ele é otimização (cache, idempotência), não dependência:
 *
 * - sem fila offline: sem conexão, o comando rejeita na hora em vez de ficar esperando;
 * - com timeout por comando;
 * - reconecta sozinho, com espera crescente até 5 s.
 *
 * Quem usa decide o que fazer quando um comando falha. A queda e a volta são logadas
 * uma vez cada, não a cada requisição.
 */
export function createRedis({ url, logger, commandTimeoutMs = 200 }: RedisOptions) {
  const client = createClient({
    url,
    disableOfflineQueue: true,
    commandOptions: { timeout: commandTimeoutMs },
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: (retries) => Math.min(retries * 200, 5_000),
    },
  });

  let down = false;
  client.on('error', (err: unknown) => {
    if (down) return;
    down = true;
    logger.warn({ err }, 'redis unavailable: running without it');
  });
  client.on('ready', () => {
    if (!down) return;
    down = false;
    logger.info('redis is back');
  });

  // Não espera: sem Redis o serviço sobe igual. Erros de conexão chegam pelo evento 'error'.
  client.connect().catch(() => undefined);
  return client;
}

export type Redis = ReturnType<typeof createRedis>;
