/**
 * Contrato do orders-service visto pelo web: espelha o corpo das respostas da API REST.
 * Na fase 4 estes tipos passam a vir do schema GraphQL do BFF.
 */

export type OrderStatus = 'pending' | 'paid' | 'cancelled';

export type Currency = 'BRL';

export interface Customer {
  name: string;
  email: string;
}

export interface OrderItem {
  productId: string;
  /** Nome e preço copiados do catálogo no momento da compra. */
  productName: string;
  unitPriceCents: number;
  quantity: number;
  subtotalCents: number;
}

export interface Order {
  id: string;
  status: OrderStatus;
  customer: Customer;
  items: OrderItem[];
  totalCents: number;
  currency: Currency;
  /** ISO 8601. */
  createdAt: string;
}

/** Corpo do POST /orders. Só produto e quantidade: preço nunca vem do cliente. */
export interface PlaceOrderRequest {
  customer: Customer;
  items: Array<{ productId: string; quantity: number }>;
}
