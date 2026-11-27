import { Suspense } from 'react';
import { ProductGrid, ProductGridSkeleton } from '@/features/catalog/ProductGrid';
import styles from './page.module.css';

// O título e o texto saem prontos do build. A grade de produtos chega por streaming,
// lida do catalog na hora da requisição (ADR 0007). Na fase 4, a home inteira passa
// a ser montada pelo BFF via Server-Driven UI.
export default function HomePage() {
  return (
    <main>
      <section className={styles.hero}>
        <h1>Direto de quem faz</h1>
        <p>Queijo, mel, café e o que mais a roça produz, de pequenos produtores do Brasil.</p>
      </section>

      <section aria-labelledby="products-heading">
        <h2 id="products-heading" className={styles.heading}>
          Produtos da semana
        </h2>
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductGrid />
        </Suspense>
      </section>
    </main>
  );
}
