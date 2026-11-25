import type { Product } from './catalog';

/**
 * Uma linha do carrinho. O preço fica aqui só para exibir o subtotal: quem define
 * o valor cobrado é o orders-service, que reprecifica tudo pelo catálogo.
 */
export interface CartLine {
  productId: Product['id'];
  slug: Product['slug'];
  name: Product['name'];
  unit: Product['unit'];
  priceCents: Product['priceCents'];
  quantity: number;
}

/** O que se passa ao adicionar um produto ao carrinho. */
export type CartProduct = Omit<CartLine, 'quantity'>;

export interface CartState {
  lines: CartLine[];
  add: (product: CartProduct, quantity?: number) => void;
  /** Quantidade 0 remove a linha. */
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}
