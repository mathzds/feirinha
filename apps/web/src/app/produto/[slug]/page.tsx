import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCartButton } from '@/features/cart/AddToCartButton';
import { getCategoryLabel, getProductBySlug, listProducts } from '@/features/catalog/catalog';
import { toCartProduct } from '@/features/catalog/ProductCard';
import { ProductThumb } from '@/features/catalog/ProductThumb';
import { formatPrice } from '@/lib/format';
import styles from './page.module.css';

// Todas as páginas de produto saem prontas do build.
export function generateStaticParams() {
  return listProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/produto/[slug]'>): Promise<Metadata> {
  const product = getProductBySlug((await params).slug);
  return product ? { title: product.name, description: product.description } : {};
}

export default async function ProductPage({ params }: PageProps<'/produto/[slug]'>) {
  const product = getProductBySlug((await params).slug);
  if (!product) notFound();

  return (
    <main>
      <Link href="/" className={styles.back}>
        ← Todos os produtos
      </Link>
      <div className={styles.layout}>
        <ProductThumb product={product} size="lg" />
        <div className={styles.info}>
          <p className={styles.category}>{getCategoryLabel(product)}</p>
          <h1>{product.name}</h1>
          <p className={styles.description}>{product.description}</p>
          <p className={styles.producer}>
            Produzido por <strong>{product.producer.name}</strong>, {product.producer.city}/
            {product.producer.state}
          </p>
          <p className={styles.price}>
            {formatPrice(product.priceCents)} <span>{product.unit}</span>
          </p>
          <div className={styles.cta}>
            <AddToCartButton product={toCartProduct(product)} />
          </div>
        </div>
      </div>
    </main>
  );
}
