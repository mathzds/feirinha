'use client';

import { useEffect, useState } from 'react';
import type { CartProduct } from '@/types/cart';
import styles from './AddToCartButton.module.css';
import { useCartStore } from '@/features/cart/store';

export function AddToCartButton({ product }: { product: CartProduct }) {
  const add = useCartStore((s) => s.add);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(timer);
  }, [added]);

  return (
    <button
      type="button"
      className={styles.button}
      data-added={added || undefined}
      aria-label={`Adicionar ${product.name} ao carrinho`}
      onClick={() => {
        add(product);
        setAdded(true);
      }}
    >
      {added ? 'Adicionado ✓' : 'Adicionar'}
    </button>
  );
}
