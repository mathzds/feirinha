import type { RoutesPlugin } from '@feirinha/service-kit';
import { z } from 'zod';
import {
  fingerprintOf,
  IdempotencyInProgressError,
  IdempotencyKeyReusedError,
  type IdempotencyStore,
} from '../../idempotency/idempotency.ts';
import {
  createOrderBodySchema,
  type OrderResponse,
  orderParamsSchema,
  orderResponseSchema,
  toOrderResponse,
} from './orders.schemas.ts';
import type { OrdersService } from './orders.service.ts';

const createOrderHeadersSchema = z.object({
  // Gerada pelo cliente uma vez por tentativa de compra (um UUID, por exemplo).
  'idempotency-key': z
    .string()
    .regex(/^[A-Za-z0-9_-]{16,128}$/)
    .optional(),
});

export interface OrdersRoutesDeps {
  service: OrdersService;
  /** Opcional: sem ele, o header Idempotency-Key é ignorado. */
  idempotency?: IdempotencyStore;
}

export function ordersRoutes({ service, idempotency }: OrdersRoutesDeps): RoutesPlugin {
  return async (app) => {
    app.post(
      '/orders',
      {
        schema: {
          headers: createOrderHeadersSchema,
          body: createOrderBodySchema,
          response: { 201: orderResponseSchema },
        },
      },
      async (request, reply) => {
        const key = idempotency ? request.headers['idempotency-key'] : undefined;
        const fingerprint = key ? fingerprintOf(request.body) : '';

        // Repetição da mesma compra (clique duplo, retry de rede): devolve o mesmo pedido.
        let reserved = false;
        if (key && idempotency) {
          const begun = await idempotency.begin(key, fingerprint);
          switch (begun.kind) {
            case 'replay':
              request.log.info({ idempotencyKey: key }, 'idempotent replay');
              // Só respostas 201 são guardadas, e o serializer valida o corpo contra o
              // schema de resposta na saída: um registro corrompido vira erro, não lixo.
              return reply
                .code(201)
                .headers({ ...begun.response.headers, 'idempotent-replayed': 'true' })
                .send(begun.response.body as OrderResponse);
            case 'in_progress':
              reply.header('retry-after', '1');
              throw new IdempotencyInProgressError();
            case 'mismatch':
              throw new IdempotencyKeyReusedError();
            case 'started':
              reserved = true;
              break;
            case 'unavailable':
              break;
          }
        }

        try {
          const order = await service.placeOrder(request.body);
          request.log.info({ orderId: order.id, totalCents: order.totalCents }, 'order placed');
          const body = toOrderResponse(order);
          const headers = { location: `/orders/${order.id}` };
          if (key && reserved) {
            await idempotency?.complete(key, fingerprint, { statusCode: 201, headers, body });
          }
          return reply.code(201).headers(headers).send(body);
        } catch (err) {
          // Falhou: libera a chave para a nova tentativa passar.
          if (key && reserved) await idempotency?.abort(key);
          throw err;
        }
      },
    );

    app.get(
      '/orders/:id',
      { schema: { params: orderParamsSchema, response: { 200: orderResponseSchema } } },
      async (request) => toOrderResponse(await service.getOrder(request.params.id)),
    );
  };
}
