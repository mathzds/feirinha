import type { FastifyBaseLogger } from 'fastify';
import { pino } from 'pino';

export type Logger = FastifyBaseLogger;

export interface LoggerOptions {
  /** Vai em todo log como `service`, para filtrar no agregador. */
  name: string;
  level?: string;
}

/**
 * Logger JSON do serviço. Criado fora do Fastify para que outras peças
 * (o TypeORM, por exemplo) escrevam no mesmo lugar e no mesmo formato.
 */
export function createLogger({ name, level = 'info' }: LoggerOptions): Logger {
  return pino({
    level,
    base: { service: name },
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  });
}
