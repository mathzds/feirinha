import type { Client } from '@opensearch-project/opensearch';
import { randomBytes } from 'node:crypto';
import type { Product } from '../products/products.types.ts';
import { searchIndexDefinition, toSearchDocument } from './search.index.ts';

const BULK_BATCH = 500;

const physicalIndexName = (alias: string) =>
  `${alias}-${Date.now()}-${randomBytes(2).toString('hex')}`;

async function indicesBehind(client: Client, alias: string): Promise<string[]> {
  const res = await client.indices.getAlias({ name: alias }, { ignore: [404] });
  return res.statusCode === 404 ? [] : Object.keys(res.body);
}

/** Cria o índice e o alias se ainda não existem. Idempotente; roda no db:migrate. */
export async function ensureSearchIndex(
  client: Client,
  alias: string,
): Promise<{ created: boolean; indices: string[] }> {
  const existing = await indicesBehind(client, alias);
  if (existing.length > 0) return { created: false, indices: existing };

  const index = physicalIndexName(alias);
  await client.indices.create({
    index,
    body: { ...searchIndexDefinition, aliases: { [alias]: {} } } as never,
  });
  return { created: true, indices: [index] };
}

/**
 * Reconstrói o índice a partir da fonte (o Mongo) sem derrubar a busca:
 * monta um índice novo ao lado, troca o alias numa operação atômica e apaga o antigo.
 * Quem estiver buscando durante o processo continua vendo o índice velho.
 *
 * É também a ferramenta de recuperação quando o dual-write deixa a busca
 * desatualizada (ADR 0008). Escritas feitas durante a reindexação vão para o índice
 * antigo e se perdem na troca; na fase 3, com eventos, isso deixa de acontecer.
 */
export async function reindexAll(
  client: Client,
  alias: string,
  products: AsyncIterable<Product>,
): Promise<{ index: string; count: number; removed: string[] }> {
  const index = physicalIndexName(alias);
  await client.indices.create({ index, body: searchIndexDefinition as never });

  let count = 0;
  let batch: unknown[] = [];
  const flush = async () => {
    if (batch.length === 0) return;
    const res = await client.bulk({ body: batch as never });
    const body = res.body as { errors: boolean; items: unknown[] };
    if (body.errors)
      throw new Error(`Bulk indexing failed: ${JSON.stringify(body.items).slice(0, 500)}`);
    batch = [];
  };

  for await (const product of products) {
    batch.push({ index: { _index: index, _id: product.id } }, toSearchDocument(product));
    count += 1;
    if (batch.length >= BULK_BATCH * 2) await flush();
  }
  await flush();
  await client.indices.refresh({ index });

  const previous = await indicesBehind(client, alias);
  await client.indices.updateAliases({
    body: {
      actions: [
        ...previous.map((old) => ({ remove: { index: old, alias } })),
        { add: { index, alias } },
      ],
    },
  });
  if (previous.length > 0) await client.indices.delete({ index: previous });

  return { index, count, removed: previous };
}
