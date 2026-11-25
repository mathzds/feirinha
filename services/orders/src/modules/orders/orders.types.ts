export const ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Customer {
  name: string;
  email: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
}

export interface NewOrder {
  customer: Customer;
  items: OrderItem[];
  totalCents: number;
  currency: 'BRL';
}

export interface Order extends NewOrder {
  id: string;
  status: OrderStatus;
  createdAt: Date;
}
