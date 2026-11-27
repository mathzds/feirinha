import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AddToCartButton } from '@/features/cart/AddToCartButton';
import { getProductBySlug } from '@/features/catalog/data';
import { getCategoryLabel, toCartProduct } from '@/features/catalog/model';
import { ProductAttributes } from '@/features/catalog/ProductAttributes';
import { ProductThumb } from '@/features/catalog/ProductThumb';
import { formatPrice } from '@/lib/format';
import styles from './page.module.css';

export async function generateMetadata({
  params,
}: PageProps<'/produto/[slug]'>): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  return product ? { title: product.name, description: product.description } : {};
}

// O slug só existe na hora da requisição: o link de volta sai pronto no shell e o
// produto chega por streaming. Slug inexistente nem chega aqui; o proxy responde 404.
export default function ProductPage({ params }: PageProps<'/produto/[slug]'>) {
  return (
    <main>
      <Link href="/" className={styles.back}>
        ← Todos os produtos
      </Link>
      <Suspense fallback={<div className={styles.skeleton} aria-busy="true" />}>
        {params.then(({ slug }) => (
          <ProductDetails slug={slug} />
        ))}
      </Suspense>
    </main>
  );
}

async function ProductDetails({ slug }: { slug: string }) {
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <div className={styles.layout}>
      <ProductThumb product={product} size="lg" />
      <div className={styles.info}>
        <p className={styles.category}>{getCategoryLabel(product)}</p>
        <h1>{product.name}</h1>
        <p className={styles.description}>{product.description}</p>
        <ProductAttributes product={product} />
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
  );
}
