import type { NewOrder, Order } from './orders.types.ts';

/**
 * Porta de persistência dos pedidos. O serviço depende só desta interface;
 * a implementação com TypeORM fica em typeorm-orders.repository.ts.
 */
export interface OrdersRepository {
  create(order: NewOrder): Promise<Order>;
  findById(id: string): Promise<Order | null>;
}
