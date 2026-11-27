import { baseEnvSchema, loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';

export const configSchema = baseEnvSchema.extend({
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.url(),
  CATALOG_URL: z.url(),
  REDIS_URL: z.url(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
});

export type Config = z.output<typeof configSchema>;

export const loadOrdersConfig = (env: Record<string, string | undefined> = process.env): Config =>
  loadConfig(configSchema, env);
