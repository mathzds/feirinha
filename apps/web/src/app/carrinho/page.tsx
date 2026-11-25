import type { Metadata } from 'next';
import { CartView } from '@/features/cart/CartView';

export const metadata: Metadata = { title: 'Carrinho' };

export default function CartPage() {
  return (
    <main>
      <h1>Carrinho</h1>
      <CartView />
    </main>
  );
}
