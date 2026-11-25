import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { formatPrice } from '@/lib/format';
import { getOrder } from '@/lib/orders-client';
import type { OrderStatus } from '@/types/order';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Pedido', robots: { index: false } };

// Record força um rótulo para cada status: um status novo no tipo quebra a compilação aqui.
const statusLabels: Record<OrderStatus, string> = {
  pending: 'Aguardando pagamento',
  paid: 'Pago',
  cancelled: 'Cancelado',
};

// O id só existe em tempo de requisição. O shell da página sai do build
// e os dados do pedido chegam por streaming dentro do Suspense.
export default function OrderPage({ params }: PageProps<'/pedido/[id]'>) {
  return (
    <main>
      <Suspense fallback={<p>Carregando pedido…</p>}>
        {params.then(({ id }) => (
          <OrderDetails id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function OrderDetails({ id }: { id: string }) {
  const order = await getOrder(id);
  if (!order) notFound();

  return (
    <div className={styles.order}>
      <h1>Pedido confirmado</h1>
      <p className={styles.meta}>
        Pedido <code>{order.id}</code> · {statusLabels[order.status]}
      </p>
      <p>
        Obrigado, {order.customer.name}! Mandamos os detalhes para {order.customer.email}.
      </p>

      <table className={styles.items}>
        <caption className={styles.srOnly}>Itens do pedido</caption>
        <thead>
          <tr>
            <th scope="col">Produto</th>
            <th scope="col">Qtd.</th>
            <th scope="col">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.productId}>
              <td>{item.productName}</td>
              <td>{item.quantity}</td>
              <td>{formatPrice(item.subtotalCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total
            </th>
            <td data-testid="order-total">{formatPrice(order.totalCents)}</td>
          </tr>
        </tfoot>
      </table>

      <Link href="/">Continuar comprando</Link>
    </div>
  );
}
