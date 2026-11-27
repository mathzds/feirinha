import { listProducts } from '@/features/catalog/data';
import { ProductCard } from '@/features/catalog/ProductCard';
import styles from './ProductGrid.module.css';

/** Lê o catálogo na hora da requisição. Use dentro de <Suspense fallback={<ProductGridSkeleton />}>. */
export async function ProductGrid() {
  const products = await listProducts();

  if (products.length === 0) {
    return <p className={styles.empty}>Nenhum produto disponível no momento.</p>;
  }

  return (
    <div className={styles.grid}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton() {
  return (
    <div className={styles.grid} aria-busy="true" aria-label="Carregando produtos">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className={styles.skeleton} />
      ))}
    </div>
  );
}
