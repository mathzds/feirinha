import type { Client } from '@opensearch-project/opensearch';
import type { Product } from '../products/products.types.ts';
import { SearchUnavailableError } from './search.errors.ts';
import { toSearchDocument } from './search.index.ts';
import {
  buildSearchBody,
  buildSuggestBody,
  parseSearchResponse,
  type RawSearchResponse,
} from './search.query.ts';
import type { SearchIndex } from './search.types.ts';

export interface OpenSearchIndexOptions {
  client: Client;
  /** Nome do alias. O índice físico por trás dele muda a cada reindexação. */
  alias: string;
}

export function createOpenSearchIndex({ client, alias }: OpenSearchIndexOptions): SearchIndex {
  async function call<T>(request: () => Promise<{ body: unknown }>): Promise<T> {
    try {
      return (await request()).body as T;
    } catch (err) {
      throw new SearchUnavailableError(err);
    }
  }

  return {
    async sync(product: Product) {
      if (product.active) {
        await call(() =>
          client.index({
            index: alias,
            id: product.id,
            body: toSearchDocument(product),
            // Sem alias, o OpenSearch criaria sozinho um índice com mapeamento adivinhado.
            require_alias: true,
          }),
        );
      } else {
        await call(() => client.delete({ index: alias, id: product.id }, { ignore: [404] }));
      }
    },

    async search(params) {
      const body = await call<RawSearchResponse>(() =>
        client.search({ index: alias, body: buildSearchBody(params) }),
      );
      return parseSearchResponse(body);
    },

    async suggest(prefix, limit) {
      const body = await call<{
        hits: { hits: Array<{ _source: { slug: string; name: string } }> };
      }>(() => client.search({ index: alias, body: buildSuggestBody(prefix, limit) as never }));
      return body.hits.hits.map(({ _source }) => ({ slug: _source.slug, name: _source.name }));
    },
  };
}
