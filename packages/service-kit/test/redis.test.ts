import { describe, expect, it } from 'vitest';
import { createLogger, createRedis } from '../src/index.ts';

describe('createRedis', () => {
  it('falha rápido quando não há Redis, em vez de esperar a conexão', async () => {
    const redis = createRedis({
      url: 'redis://127.0.0.1:1',
      logger: createLogger({ name: 'test', level: 'silent' }),
    });
    const started = Date.now();

    await expect(redis.get('qualquer')).rejects.toThrow();

    expect(Date.now() - started).toBeLessThan(500);
    redis.destroy();
  });
});
