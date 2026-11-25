import type { Metadata } from 'next';
import { CheckoutForm } from '@/features/checkout/CheckoutForm';

export const metadata: Metadata = { title: 'Finalizar compra' };

export default function CheckoutPage() {
  return (
    <main>
      <h1>Finalizar compra</h1>
      <CheckoutForm />
    </main>
  );
}
