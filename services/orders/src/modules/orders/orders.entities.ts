import { EntitySchema } from 'typeorm';
import type { OrderStatus } from './orders.types.ts';

/**
 * Modelo de persistência, separado do modelo de domínio (orders.types.ts).
 * Só o repositório TypeORM conhece estes tipos; o resto do serviço fala em Order.
 *
 * EntitySchema em vez de decorators: decorators não são sintaxe apagável, e o Node
 * não roda o arquivo sem um passo de build (ADR 0002 e ADR 0005).
 */

export interface OrderRecord {
  id: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  totalCents: number;
  currency: 'BRL';
  createdAt: Date;
  items: OrderItemRecord[];
}

export interface OrderItemRecord {
  orderId: string;
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  order?: OrderRecord;
}

export const OrderSchema = new EntitySchema<OrderRecord>({
  name: 'Order',
  tableName: 'orders',
  columns: {
    id: { type: 'uuid', primary: true, default: () => 'uuidv7()' },
    status: { type: 'text', default: 'pending' },
    customerName: { name: 'customer_name', type: 'text' },
    customerEmail: { name: 'customer_email', type: 'text' },
    totalCents: { name: 'total_cents', type: 'integer' },
    currency: { type: 'char', length: 3, default: 'BRL' },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
  relations: {
    items: { type: 'one-to-many', target: 'OrderItem', inverseSide: 'order' },
  },
});

export const OrderItemSchema = new EntitySchema<OrderItemRecord>({
  name: 'OrderItem',
  tableName: 'order_items',
  columns: {
    orderId: { name: 'order_id', type: 'uuid', primary: true },
    productId: { name: 'product_id', type: 'text', primary: true },
    productName: { name: 'product_name', type: 'text' },
    unitPriceCents: { name: 'unit_price_cents', type: 'integer' },
    quantity: { type: 'integer' },
  },
  relations: {
    order: {
      type: 'many-to-one',
      target: 'Order',
      inverseSide: 'items',
      joinColumn: { name: 'order_id' },
      onDelete: 'CASCADE',
    },
  },
});
