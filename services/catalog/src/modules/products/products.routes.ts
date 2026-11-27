import type { RoutesPlugin } from '@feirinha/service-kit';
import {
  listQuerySchema,
  listResponseSchema,
  lookupBodySchema,
  lookupResponseSchema,
  productInputSchema,
  productParamsSchema,
  productResponseSchema,
  slugParamsSchema,
} from './products.schemas.ts';
import type { ProductsService } from './products.service.ts';
import type { Product } from './products.types.ts';

function toResponse(product: Product) {
  return {
    ...product,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export function productsRoutes(service: ProductsService): RoutesPlugin {
  return async (app) => {
    app.get(
      '/products',
      { schema: { querystring: listQuerySchema, response: { 200: listResponseSchema } } },
      async (request) => {
        const page = await service.list(request.query);
        return { items: page.items.map(toResponse), nextCursor: page.nextCursor };
      },
    );

    app.get(
      '/products/:slug',
      { schema: { params: slugParamsSchema, response: { 200: productResponseSchema } } },
      async (request) => toResponse(await service.getBySlug(request.params.slug)),
    );

    // POST porque a lista de ids pode passar do tamanho seguro de uma URL.
    app.post(
      '/products/lookup',
      { schema: { body: lookupBodySchema, response: { 200: lookupResponseSchema } } },
      async (request) => ({ items: (await service.lookup(request.body.ids)).map(toResponse) }),
    );

    // Escrita sem autenticação: o catalog não fica exposto fora da rede interna.
    // Quando houver painel do produtor, a autorização entra no BFF.
    app.post(
      '/products',
      { schema: { body: productInputSchema, response: { 201: productResponseSchema } } },
      async (request, reply) => {
        const product = await service.create(request.body);
        request.log.info({ productId: product.id, slug: product.slug }, 'product created');
        return reply
          .code(201)
          .header('location', `/products/${product.slug}`)
          .send(toResponse(product));
      },
    );

    app.put(
      '/products/:id',
      {
        schema: {
          params: productParamsSchema,
          body: productInputSchema,
          response: { 200: productResponseSchema },
        },
      },
      async (request) => {
        const product = await service.replace(request.params.id, request.body);
        request.log.info({ productId: product.id }, 'product updated');
        return toResponse(product);
      },
    );
  };
}
