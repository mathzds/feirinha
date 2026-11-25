import type { RoutesPlugin } from '@feirinha/service-kit';
import {
  createOrderBodySchema,
  orderParamsSchema,
  orderResponseSchema,
  toOrderResponse,
} from './orders.schemas.ts';
import type { OrdersService } from './orders.service.ts';

export function ordersRoutes(service: OrdersService): RoutesPlugin {
  return async (app) => {
    app.post(
      '/orders',
      { schema: { body: createOrderBodySchema, response: { 201: orderResponseSchema } } },
      async (request, reply) => {
        const order = await service.placeOrder(request.body);
        request.log.info({ orderId: order.id, totalCents: order.totalCents }, 'order placed');
        return reply
          .code(201)
          .header('location', `/orders/${order.id}`)
          .send(toOrderResponse(order));
      },
    );

    app.get(
      '/orders/:id',
      { schema: { params: orderParamsSchema, response: { 200: orderResponseSchema } } },
      async (request) => toOrderResponse(await service.getOrder(request.params.id)),
    );
  };
}
