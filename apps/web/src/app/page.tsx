import { listProducts } from '@/features/catalog/catalog';
import { ProductCard } from '@/features/catalog/ProductCard';
import styles from './page.module.css';

export default function HomePage() {
  const products = listProducts();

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
        <div className={styles.grid}>
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}
