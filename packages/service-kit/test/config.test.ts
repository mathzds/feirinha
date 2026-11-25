import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { baseEnvSchema, ConfigError, loadConfig } from '../src/index.ts';

const schema = baseEnvSchema.extend({ DATABASE_URL: z.url() });

describe('loadConfig', () => {
  it('aplica defaults e converte tipos', () => {
    const config = loadConfig(schema, {
      PORT: '3001',
      DATABASE_URL: 'postgres://u:p@localhost/db',
    });

    expect(config).toEqual({
      NODE_ENV: 'development',
      HOST: '0.0.0.0',
      PORT: 3001,
      LOG_LEVEL: 'info',
      DATABASE_URL: 'postgres://u:p@localhost/db',
    });
  });

  it('falha com uma mensagem que diz qual variável está errada', () => {
    expect(() => loadConfig(schema, { PORT: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig(schema, { PORT: 'abc' })).toThrow(/PORT[\s\S]*DATABASE_URL/);
  });
});
