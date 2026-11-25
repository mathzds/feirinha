import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import type { CartProduct } from '@/types/cart';
import type { Product } from '@/types/catalog';
import { AddToCartButton } from '../cart/AddToCartButton';
import { getCategoryLabel } from './catalog';
import styles from './ProductCard.module.css';
import { ProductThumb } from './ProductThumb';

export function toCartProduct(product: Product): CartProduct {
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    unit: product.unit,
    priceCents: product.priceCents,
  };
}

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className={styles.card} aria-labelledby={`product-${product.id}`}>
      <Link href={`/produto/${product.slug}`} className={styles.link}>
        <ProductThumb product={product} />
        <p className={styles.category}>{getCategoryLabel(product)}</p>
        <h3 id={`product-${product.id}`} className={styles.name}>
          {product.name}
        </h3>
        <p className={styles.producer}>
          {product.producer.name} · {product.producer.city}/{product.producer.state}
        </p>
      </Link>
      <div className={styles.footer}>
        <p className={styles.price}>
          {formatPrice(product.priceCents)} <span>{product.unit}</span>
        </p>
        <AddToCartButton product={toCartProduct(product)} />
      </div>
    </article>
  );
}
