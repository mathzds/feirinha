import type pg from 'pg';
import { withTransaction } from '../../db/transaction.ts';
import type { NewOrder, Order, OrderItem, OrderStatus } from './orders.types.ts';

export interface OrdersRepository {
  create(order: NewOrder): Promise<Order>;
  findById(id: string): Promise<Order | null>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  customer_name: string;
  customer_email: string;
  total_cents: number;
  currency: 'BRL';
  created_at: Date;
  items: OrderItem[];
}

export function createPgOrdersRepository(pool: pg.Pool): OrdersRepository {
  return {
    create(order) {
      return withTransaction(pool, async (client) => {
        const { rows } = await client.query<Pick<OrderRow, 'id' | 'status' | 'created_at'>>(
          `INSERT INTO orders (customer_name, customer_email, total_cents, currency)
           VALUES ($1, $2, $3, $4)
           RETURNING id, status, created_at`,
          [order.customer.name, order.customer.email, order.totalCents, order.currency],
        );
        const inserted = rows[0];
        if (!inserted) throw new Error('INSERT INTO orders returned no row');

        // Um único INSERT para todos os itens, em vez de um por item.
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
           SELECT $1, * FROM unnest($2::text[], $3::text[], $4::int[], $5::int[])`,
          [
            inserted.id,
            order.items.map((i) => i.productId),
            order.items.map((i) => i.productName),
            order.items.map((i) => i.unitPriceCents),
            order.items.map((i) => i.quantity),
          ],
        );

        return {
          ...order,
          id: inserted.id,
          status: inserted.status,
          createdAt: inserted.created_at,
        };
      });
    },

    async findById(id) {
      const { rows } = await pool.query<OrderRow>(
        `SELECT o.id, o.status, o.customer_name, o.customer_email, o.total_cents, o.currency, o.created_at,
                json_agg(
                  json_build_object(
                    'productId', i.product_id,
                    'productName', i.product_name,
                    'unitPriceCents', i.unit_price_cents,
                    'quantity', i.quantity
                  ) ORDER BY i.product_name
                ) AS items
         FROM orders o
         JOIN order_items i ON i.order_id = o.id
         WHERE o.id = $1
         GROUP BY o.id`,
        [id],
      );
      const row = rows[0];
      if (!row) return null;

      return {
        id: row.id,
        status: row.status,
        customer: { name: row.customer_name, email: row.customer_email },
        items: row.items,
        totalCents: row.total_cents,
        currency: row.currency,
        createdAt: row.created_at,
      };
    },
  };
}
