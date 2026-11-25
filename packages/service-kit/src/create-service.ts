import Fastify, { type FastifyServerOptions, LogController } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { randomUUID } from 'node:crypto';
import { registerErrorHandling } from './errors.ts';
import { type HealthCheck, registerHealthRoutes } from './health.ts';
import { createLogger, type Logger } from './logger.ts';

export interface ServiceOptions {
  /** Vai em todo log como `service`, para filtrar no agregador. */
  name: string;
  /** Usado só quando `logger` não é passado. */
  logLevel?: string;
  /** Logger já criado com `createLogger`, para compartilhar com outras peças do serviço. */
  logger?: Logger;
  healthChecks?: Record<string, HealthCheck>;
  /** Sobrescreve outras opções do Fastify. */
  fastify?: Omit<FastifyServerOptions, 'logger' | 'loggerInstance'>;
}

export function createService({
  name,
  logLevel = 'info',
  logger = createLogger({ name, level: logLevel }),
  healthChecks = {},
  fastify,
}: ServiceOptions) {
  const app = Fastify({
    loggerInstance: logger,
    // Aceita o id que vem de quem chamou (BFF, gateway) para correlacionar logs entre serviços.
    requestIdHeader: 'x-request-id',
    logController: new LogController({ requestIdLogLabel: 'requestId' }),
    genReqId: () => randomUUID(),
    ...fastify,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  registerErrorHandling(app);
  registerHealthRoutes(app, healthChecks);

  return app;
}

export type Service = ReturnType<typeof createService>;
