import type { Logger } from '@feirinha/service-kit';
import type { Logger as TypeOrmLogger } from 'typeorm';

/**
 * Manda os logs do TypeORM para o logger do serviço, em JSON e com `component: typeorm`.
 *
 * Os parâmetros das queries ficam de fora de propósito: carregam dados de cliente
 * (nome, e-mail). Query com erro vai como warn porque o handler HTTP já loga o erro
 * da requisição; aqui o que interessa é qual SQL falhou.
 */
export function createTypeOrmLogger(logger: Logger): TypeOrmLogger {
  const log = logger.child({ component: 'typeorm' });
  return {
    logQuery: (query) => log.debug({ query }, 'query'),
    logQueryError: (error, query) => log.warn({ err: error, query }, 'query failed'),
    logQuerySlow: (durationMs, query) => log.warn({ durationMs, query }, 'slow query'),
    logSchemaBuild: (message) => log.debug(message),
    logMigration: (message) => log.info(message),
    log: (level, message) =>
      level === 'warn' ? log.warn(String(message)) : log.info(String(message)),
  };
}
