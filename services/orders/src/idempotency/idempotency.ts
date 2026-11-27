import { AppError, type Logger, type Redis } from '@feirinha/service-kit';
import { createHash } from 'node:crypto';

/** Resposta guardada para devolver de novo quando a mesma chave voltar. */
export interface StoredResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
}

export type BeginResult =
  /** Primeira vez desta chave: pode processar. */
  | { kind: 'started' }
  /** Já processada com o mesmo corpo: devolva a mesma resposta. */
  | { kind: 'replay'; response: StoredResponse }
  /** Outra requisição com esta chave ainda está rodando. */
  | { kind: 'in_progress' }
  /** A chave já foi usada com outro corpo. */
  | { kind: 'mismatch' }
  /** Sem como saber (Redis fora): segue sem garantia de idempotência. */
  | { kind: 'unavailable' };

export interface IdempotencyStore {
  begin(key: string, fingerprint: string): Promise<BeginResult>;
  complete(key: string, fingerprint: string, response: StoredResponse): Promise<void>;
  /** Libera a chave depois de uma falha, para o cliente poder tentar de novo. */
  abort(key: string): Promise<void>;
}

export class IdempotencyInProgressError extends AppError {
  constructor() {
    super(
      'IDEMPOTENCY_IN_PROGRESS',
      'A request with this Idempotency-Key is still being processed',
      409,
    );
  }
}

export class IdempotencyKeyReusedError extends AppError {
  constructor() {
    super(
      'IDEMPOTENCY_KEY_REUSED',
      'This Idempotency-Key was already used with a different body',
      422,
    );
  }
}

/** Impressão digital do corpo já validado. O zod devolve as chaves sempre na mesma ordem. */
export function fingerprintOf(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body)).digest('hex');
}

// Tempo para o cliente repetir uma requisição e receber a mesma resposta.
const TTL_S = 24 * 60 * 60;

type Entry =
  | { state: 'in_progress'; fingerprint: string }
  | { state: 'completed'; fingerprint: string; response: StoredResponse };

const keyFor = (key: string) => `orders:idempotency:${key}`;

/**
 * Chaves de idempotência no Redis. O SET NX é atômico: entre duas requisições com a mesma
 * chave chegando juntas, só uma consegue reservar.
 *
 * Se o Redis estiver fora, o checkout segue sem a garantia (fail-open). Um pedido duplicado
 * fica pendente e não cobra nada, e derrubar o checkout custaria mais (ADR 0009).
 */
export function createRedisIdempotencyStore(redis: Redis, logger: Logger): IdempotencyStore {
  return {
    async begin(key, fingerprint) {
      try {
        const entry: Entry = { state: 'in_progress', fingerprint };
        const reserved = await redis.set(keyFor(key), JSON.stringify(entry), {
          condition: 'NX',
          expiration: { type: 'EX', value: TTL_S },
        });
        if (reserved === 'OK') return { kind: 'started' };

        const raw = await redis.get(keyFor(key));
        // Expirou entre o SET e o GET: trata como em andamento, o cliente tenta de novo.
        if (typeof raw !== 'string') return { kind: 'in_progress' };
        const existing = JSON.parse(raw) as Entry;
        if (existing.fingerprint !== fingerprint) return { kind: 'mismatch' };
        return existing.state === 'completed'
          ? { kind: 'replay', response: existing.response }
          : { kind: 'in_progress' };
      } catch (err) {
        logger.warn({ err }, 'idempotency store unavailable: processing without it');
        return { kind: 'unavailable' };
      }
    },

    async complete(key, fingerprint, response) {
      const entry: Entry = { state: 'completed', fingerprint, response };
      try {
        await redis.set(keyFor(key), JSON.stringify(entry), {
          condition: 'XX',
          expiration: 'KEEPTTL',
        });
      } catch (err) {
        // O pedido já foi criado. Sem isto, uma repetição recebe 409 até a chave expirar.
        logger.warn({ err }, 'could not store idempotent response');
      }
    },

    async abort(key) {
      try {
        await redis.del(keyFor(key));
      } catch (err) {
        logger.warn({ err }, 'could not release idempotency key');
      }
    },
  };
}
