import { baseEnvSchema, loadConfig } from '@feirinha/service-kit';
import { z } from 'zod';

// Não usa z.url(): URL de replica set tem vários hosts (mongodb://a:1,b:2/), que o parser de URL recusa.
export const mongoUrlSchema = z.string().regex(/^mongodb(\+srv)?:\/\//, 'URL do MongoDB');

export const configSchema = baseEnvSchema.extend({
  PORT: z.coerce.number().int().positive().default(3002),
  MONGODB_URL: mongoUrlSchema,
  MONGODB_DATABASE: z.string().min(1).default('catalog'),
  MONGODB_POOL_MAX: z.coerce.number().int().positive().default(10),
});

export type Config = z.output<typeof configSchema>;

export const loadCatalogConfig = (env: Record<string, string | undefined> = process.env): Config =>
  loadConfig(configSchema, env);
