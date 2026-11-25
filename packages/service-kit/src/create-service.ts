import Fastify, { type FastifyServerOptions, LogController } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { randomUUID } from 'node:crypto';
import { registerErrorHandling } from './errors.ts';
import { type HealthCheck, registerHealthRoutes } from './health.ts';

export interface ServiceOptions {
  /** Vai em todo log como `service`, para filtrar no agregador. */
  name: string;
  logLevel?: string;
  healthChecks?: Record<string, HealthCheck>;
  /** Sobrescreve opções do Fastify (por exemplo, `logger: false` em teste). */
  fastify?: FastifyServerOptions;
}

export function createService({
  name,
  logLevel = 'info',
  healthChecks = {},
  fastify,
}: ServiceOptions) {
  const app = Fastify({
    logger: {
      level: logLevel,
      base: { service: name },
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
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
