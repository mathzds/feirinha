import { z } from 'zod';
import { ORDER_STATUSES, type Order } from './orders.types.ts';

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
});

export const createOrderBodySchema = z.object({
  customer: customerSchema,
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
});

export const orderParamsSchema = z.object({
  id: z.uuid(),
});

export const orderResponseSchema = z.object({
  id: z.uuid(),
  status: z.enum(ORDER_STATUSES),
  customer: customerSchema,
  items: z.array(
    z.object({
      productId: z.string(),
      productName: z.string(),
      unitPriceCents: z.number().int(),
      quantity: z.number().int(),
      subtotalCents: z.number().int(),
    }),
  ),
  totalCents: z.number().int(),
  currency: z.literal('BRL'),
  createdAt: z.iso.datetime(),
});

export type OrderResponse = z.infer<typeof orderResponseSchema>;

export function toOrderResponse(order: Order): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    customer: order.customer,
    items: order.items.map((item) => ({
      ...item,
      subtotalCents: item.unitPriceCents * item.quantity,
    })),
    totalCents: order.totalCents,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
  };
}
