import type { DataSource } from 'typeorm';
import { OrderItemSchema, type OrderRecord, OrderSchema } from './orders.entities.ts';
import type { OrdersRepository } from './orders.repository.ts';
import type { Order } from './orders.types.ts';

type InsertedOrder = Pick<OrderRecord, 'id' | 'status' | 'createdAt'>;

export function createTypeOrmOrdersRepository(dataSource: DataSource): OrdersRepository {
  return {
    create(order) {
      // Pedido e itens na mesma transação. Na fase 3, o evento do Outbox entra aqui também.
      return dataSource.transaction(async (manager) => {
        // insert em vez de save: o save faz um SELECT antes para decidir entre INSERT e UPDATE.
        const result = await manager.insert(OrderSchema, {
          customerName: order.customer.name,
          customerEmail: order.customer.email,
          totalCents: order.totalCents,
          currency: order.currency,
        });
        // id, status e created_at vêm dos defaults do banco, via RETURNING.
        const inserted = result.generatedMaps[0] as InsertedOrder | undefined;
        if (!inserted) throw new Error('INSERT INTO orders returned no row');

        // Um único INSERT com todos os itens.
        await manager.insert(
          OrderItemSchema,
          order.items.map((item) => ({ ...item, orderId: inserted.id })),
        );

        return {
          ...order,
          id: inserted.id,
          status: inserted.status,
          createdAt: inserted.createdAt,
        };
      });
    },

    async findById(id) {
      const record = await dataSource
        .getRepository(OrderSchema)
        .createQueryBuilder('o')
        .innerJoinAndSelect('o.items', 'i')
        .where('o.id = :id', { id })
        .orderBy('i.productName', 'ASC')
        .getOne();
      return record ? toOrder(record) : null;
    },
  };
}

function toOrder(record: OrderRecord): Order {
  return {
    id: record.id,
    status: record.status,
    customer: { name: record.customerName, email: record.customerEmail },
    items: record.items.map(({ productId, productName, unitPriceCents, quantity }) => ({
      productId,
      productName,
      unitPriceCents,
      quantity,
    })),
    totalCents: record.totalCents,
    currency: record.currency,
    createdAt: record.createdAt,
  };
}
