'use client';

import Link from 'next/link';
import styles from './CartLink.module.css';
import { selectItemCount, useCartHydrated, useCartStore } from '@/features/cart/store';

export function CartLink() {
  const count = useCartStore(selectItemCount);
  const hydrated = useCartHydrated();

  return (
    <Link href="/carrinho" className={styles.link}>
      Carrinho
      {hydrated && count > 0 && (
        <span className={styles.badge} data-testid="cart-count">
          {count}
        </span>
      )}
    </Link>
  );
}
