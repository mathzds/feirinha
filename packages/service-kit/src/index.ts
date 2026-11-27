export { createService, type Service, type ServiceOptions } from './create-service.ts';
export { startService, type StartOptions } from './start.ts';
export { createLogger, type Logger, type LoggerOptions } from './logger.ts';
export { createRedis, type Redis, type RedisOptions } from './redis.ts';
export { AppError, type ProblemDetails } from './errors.ts';
export type { HealthCheck } from './health.ts';
export { baseEnvSchema, ConfigError, loadConfig } from './config.ts';

/** Tipo dos plugins de rota, já com validação e tipagem via zod. */
export type { FastifyPluginAsyncZod as RoutesPlugin } from 'fastify-type-provider-zod';
