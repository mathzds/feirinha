import type { ProductSummary } from '@/types/catalog';
import styles from './ProductThumb.module.css';

/** Placeholder até o catálogo ter imagens de verdade (fase 2, com upload). */
export function ProductThumb({
  product,
  size = 'md',
}: {
  product: Pick<ProductSummary, 'name' | 'category'>;
  size?: 'md' | 'lg';
}) {
  return (
    <div className={styles.thumb} data-category={product.category} data-size={size} aria-hidden>
      {product.name.charAt(0)}
    </div>
  );
}
