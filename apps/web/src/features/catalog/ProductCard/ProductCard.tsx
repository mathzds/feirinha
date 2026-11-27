import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { AddToCartButton } from '@/features/cart/AddToCartButton';
import { getCategoryLabel, toCartProduct } from '@/features/catalog/model';
import { ProductThumb } from '@/features/catalog/ProductThumb';
import type { ProductSummary } from '@/types/catalog';
import styles from './ProductCard.module.css';

export function ProductCard({ product }: { product: ProductSummary }) {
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
