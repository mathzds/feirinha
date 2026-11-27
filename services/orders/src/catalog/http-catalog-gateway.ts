import { AppError } from '@feirinha/service-kit';
import { z } from 'zod';
import type { CatalogGateway, CatalogProduct } from './catalog-gateway.ts';

export class CatalogUnavailableError extends AppError {
  constructor(reason: string, cause?: unknown) {
    super('CATALOG_UNAVAILABLE', `Catalog service is unavailable: ${reason}`, 503, undefined, {
      cause,
    });
  }
}

// A resposta define o preço cobrado, então é validada aqui, na fronteira, em vez de confiada.
const lookupResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      priceCents: z.number().int().positive(),
    }),
  ),
});

export interface HttpCatalogGatewayOptions {
  baseUrl: string;
  /** O checkout espera por isso. Melhor falhar rápido com 503 do que segurar a requisição. */
  timeoutMs?: number;
}

export function createHttpCatalogGateway({
  baseUrl,
  timeoutMs = 2_000,
}: HttpCatalogGatewayOptions): CatalogGateway {
  const lookupUrl = new URL('/products/lookup', baseUrl);

  return {
    async findByIds(ids) {
      let res: Response;
      try {
        res = await fetch(lookupUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ids }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        throw new CatalogUnavailableError('request failed', err);
      }
      if (!res.ok) throw new CatalogUnavailableError(`status ${res.status}`);

      const body = lookupResponseSchema.safeParse(await res.json().catch(() => null));
      if (!body.success) throw new CatalogUnavailableError('unexpected response', body.error);

      return new Map<string, CatalogProduct>(
        body.data.items.map(({ id, name, priceCents }) => [id, { id, name, priceCents }]),
      );
    },
  };
}
