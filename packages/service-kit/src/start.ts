import type { FastifyInstance } from 'fastify';

export interface StartOptions {
  port: number;
  host: string;
  /** Tempo máximo para drenar requisições antes de forçar a saída. */
  shutdownTimeoutMs?: number;
}

/**
 * Sobe o servidor e trata SIGTERM/SIGINT.
 *
 * No shutdown, o Fastify para de aceitar conexões e responde 503 nas novas
 * (return503OnClosing), espera as requisições em andamento e roda os hooks onClose
 * (onde o serviço fecha o pool do banco). Se travar, sai à força depois do timeout.
 */
export async function startService(
  app: FastifyInstance,
  { port, host, shutdownTimeoutMs = 10_000 }: StartOptions,
): Promise<void> {
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, 'shutting down');

    const forceExit = setTimeout(() => {
      app.log.error({ shutdownTimeoutMs }, 'graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, shutdownTimeoutMs);
    forceExit.unref();

    try {
      await app.close();
      app.log.info('shutdown complete');
    } catch (err) {
      app.log.error({ err }, 'error during shutdown');
      process.exitCode = 1;
    }
  };

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, (s) => void shutdown(s));
  }

  await app.listen({ port, host });
}
