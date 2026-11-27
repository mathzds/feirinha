import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError, createService, type HealthCheck } from '../src/index.ts';

function buildTestService(healthChecks: Record<string, HealthCheck> = {}) {
  const app = createService({ name: 'test', healthChecks, logLevel: 'silent' });

  app.post('/echo', { schema: { body: z.object({ name: z.string().min(2) }) } }, (request) => ({
    hello: request.body.name,
  }));
  app.get('/conflict', () => {
    throw new AppError('ALREADY_EXISTS', 'Thing already exists', 409, { id: 'x' });
  });
  app.get('/dependency-down', () => {
    throw new AppError('UPSTREAM_DOWN', 'Upstream is unavailable', 503, undefined, {
      cause: new Error('connect ECONNREFUSED 10.0.0.7:3002'),
    });
  });
  app.get('/boom', () => {
    throw new Error('database password is hunter2');
  });

  return app;
}

describe('createService', () => {
  it('responde liveness sem olhar dependências', async () => {
    const app = buildTestService({ db: () => Promise.reject(new Error('down')) });

    const res = await app.inject({ method: 'GET', url: '/healthz' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('responde readiness 503 quando uma dependência falha', async () => {
    const app = buildTestService({
      db: () => Promise.resolve(),
      cache: () => Promise.reject(new Error('connection refused')),
    });

    const res = await app.inject({ method: 'GET', url: '/readyz' });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({
      status: 'unavailable',
      checks: { db: 'ok', cache: 'failing' },
    });
  });

  it('devolve problem+json 400 quando o corpo não passa na validação', async () => {
    const app = buildTestService();

    const res = await app.inject({ method: 'POST', url: '/echo', payload: { name: 'x' } });

    expect(res.statusCode).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.json()).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
  });

  it('usa status, código e detalhes do AppError', async () => {
    const app = buildTestService();

    const res = await app.inject({ method: 'GET', url: '/conflict' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({
      title: 'Conflict',
      code: 'ALREADY_EXISTS',
      detail: 'Thing already exists',
      errors: { id: 'x' },
    });
  });

  it('responde 5xx esperado sem vazar a causa', async () => {
    const app = buildTestService();

    const res = await app.inject({ method: 'GET', url: '/dependency-down' });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ code: 'UPSTREAM_DOWN', title: 'Service Unavailable' });
    expect(res.body).not.toContain('ECONNREFUSED');
  });

  it('não vaza a mensagem de erros inesperados', async () => {
    const app = buildTestService();

    const res = await app.inject({ method: 'GET', url: '/boom' });

    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('hunter2');
    expect(res.json()).toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it('responde 404 em problem+json para rota inexistente', async () => {
    const app = buildTestService();

    const res = await app.inject({ method: 'GET', url: '/nope' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: 'ROUTE_NOT_FOUND' });
  });

  it('propaga o x-request-id recebido', async () => {
    const app = buildTestService();

    const res = await app.inject({
      method: 'GET',
      url: '/healthz',
      headers: { 'x-request-id': 'abc-123' },
    });

    expect(res.headers['x-request-id']).toBe('abc-123');
  });
});
