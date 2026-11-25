import { AppError } from '@feirinha/service-kit';
import type { CatalogGateway } from '../../catalog/catalog-gateway.ts';
import type { OrdersRepository } from './orders.repository.ts';
import type { Customer, Order, OrderItem } from './orders.types.ts';

export class UnknownProductsError extends AppError {
  constructor(productIds: string[]) {
    super('UNKNOWN_PRODUCTS', `Unknown products: ${productIds.join(', ')}`, 422, { productIds });
  }
}

export class OrderNotFoundError extends AppError {
  constructor(id: string) {
    super('ORDER_NOT_FOUND', `Order ${id} not found`, 404);
  }
}

export interface PlaceOrderInput {
  customer: Customer;
  items: ReadonlyArray<{ productId: string; quantity: number }>;
}

export interface OrdersServiceDeps {
  repository: OrdersRepository;
  catalog: CatalogGateway;
}

export function createOrdersService({ repository, catalog }: OrdersServiceDeps) {
  return {
    /**
     * O cliente manda só produto e quantidade. Nome e preço vêm do catálogo,
     * senão qualquer um compraria queijo por R$ 0,01 editando o request.
     */
    async placeOrder(input: PlaceOrderInput): Promise<Order> {
      const quantities = new Map<string, number>();
      for (const { productId, quantity } of input.items) {
        quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
      }

      const productIds = [...quantities.keys()];
      const products = await catalog.findByIds(productIds);

      const items: OrderItem[] = [];
      const missing: string[] = [];
      for (const [productId, quantity] of quantities) {
        const product = products.get(productId);
        if (!product) {
          missing.push(productId);
          continue;
        }
        items.push({
          productId,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity,
        });
      }
      if (missing.length > 0) throw new UnknownProductsError(missing);

      const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

      return repository.create({ customer: input.customer, items, totalCents, currency: 'BRL' });
    },

    async getOrder(id: string): Promise<Order> {
      const order = await repository.findById(id);
      if (!order) throw new OrderNotFoundError(id);
      return order;
    },
  };
}

export type OrdersService = ReturnType<typeof createOrdersService>;
