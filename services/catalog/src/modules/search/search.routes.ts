import type { RoutesPlugin } from '@feirinha/service-kit';
import {
  searchQuerySchema,
  searchResponseSchema,
  suggestQuerySchema,
  suggestResponseSchema,
} from './search.schemas.ts';
import type { PriceRangeKey, SearchIndex } from './search.types.ts';

export function searchRoutes(search: SearchIndex): RoutesPlugin {
  return async (app) => {
    app.get(
      '/search',
      { schema: { querystring: searchQuerySchema, response: { 200: searchResponseSchema } } },
      async (request) => {
        const { q, category, state, price, sort, page, limit } = request.query;
        const result = await search.search({
          q,
          categories: category,
          states: state,
          prices: price as PriceRangeKey[],
          sort,
          page,
          limit,
        });
        return { ...result, page, limit };
      },
    );

    app.get(
      '/search/suggest',
      { schema: { querystring: suggestQuerySchema, response: { 200: suggestResponseSchema } } },
      async (request) => ({ items: await search.suggest(request.query.q, request.query.limit) }),
    );
  };
}
