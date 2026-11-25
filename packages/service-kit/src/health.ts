import type { FastifyInstance } from 'fastify';

/** Resolve se a dependência está ok, rejeita se não está. */
export type HealthCheck = () => Promise<unknown>;

const CHECK_TIMEOUT_MS = 2_000;

async function runCheck(check: HealthCheck): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`timed out after ${CHECK_TIMEOUT_MS}ms`)),
      CHECK_TIMEOUT_MS,
    );
  });
  try {
    await Promise.race([check(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * /healthz (liveness) diz só se o processo está de pé. Não olha dependências:
 * se o banco cair, reiniciar o pod não resolve e só piora.
 *
 * /readyz (readiness) checa as dependências. Se falhar, o Kubernetes tira o pod
 * do balanceamento até ele se recuperar.
 */
export function registerHealthRoutes(
  app: FastifyInstance,
  checks: Record<string, HealthCheck>,
): void {
  app.get('/healthz', { logLevel: 'silent' }, () => ({ status: 'ok' }));

  app.get('/readyz', { logLevel: 'silent' }, async (_request, reply) => {
    const results = await Promise.all(
      Object.entries(checks).map(async ([name, check]) => {
        try {
          await runCheck(check);
          return [name, 'ok'] as const;
        } catch (err) {
          // app.log, não request.log: a rota é silenciosa para não poluir o log com probes,
          // mas uma dependência fora do ar precisa aparecer.
          app.log.warn({ err, check: name }, 'readiness check failed');
          return [name, 'failing'] as const;
        }
      }),
    );
    const ready = results.every(([, status]) => status === 'ok');
    return reply
      .code(ready ? 200 : 503)
      .send({ status: ready ? 'ok' : 'unavailable', checks: Object.fromEntries(results) });
  });
}
