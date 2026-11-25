'use client';

import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import styles from './CartView.module.css';
import {
  MAX_QUANTITY,
  selectSubtotalCents,
  useCartHydrated,
  useCartStore,
} from '@/features/cart/store';

export function CartView() {
  const hydrated = useCartHydrated();
  const lines = useCartStore((s) => s.lines);
  const subtotal = useCartStore(selectSubtotalCents);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);

  if (!hydrated) return <p className={styles.muted}>Carregando carrinho…</p>;

  if (lines.length === 0) {
    return (
      <div className={styles.empty}>
        <p>Seu carrinho está vazio.</p>
        <Link href="/">Ver produtos</Link>
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <ul className={styles.lines}>
        {lines.map((line) => (
          <li key={line.productId} className={styles.line}>
            <div>
              <Link href={`/produto/${line.slug}`} className={styles.name}>
                {line.name}
              </Link>
              <p className={styles.muted}>
                {formatPrice(line.priceCents)} · {line.unit}
              </p>
            </div>

            <div className={styles.quantity} role="group" aria-label={`Quantidade de ${line.name}`}>
              <button
                type="button"
                aria-label={`Diminuir ${line.name}`}
                onClick={() => setQuantity(line.productId, line.quantity - 1)}
              >
                −
              </button>
              <output aria-live="polite">{line.quantity}</output>
              <button
                type="button"
                aria-label={`Aumentar ${line.name}`}
                disabled={line.quantity >= MAX_QUANTITY}
                onClick={() => setQuantity(line.productId, line.quantity + 1)}
              >
                +
              </button>
            </div>

            <p className={styles.subtotal}>{formatPrice(line.priceCents * line.quantity)}</p>

            <button
              type="button"
              className={styles.remove}
              aria-label={`Remover ${line.name}`}
              onClick={() => remove(line.productId)}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>

      <aside className={styles.summary}>
        <p>
          Subtotal <strong data-testid="cart-subtotal">{formatPrice(subtotal)}</strong>
        </p>
        <Link href="/checkout" className={styles.checkout}>
          Finalizar compra
        </Link>
      </aside>
    </div>
  );
}
