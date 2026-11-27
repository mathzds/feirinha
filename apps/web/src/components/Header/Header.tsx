import Link from 'next/link';
import { CartLink } from '@/features/cart/CartLink';
import { SearchBox } from '@/features/search/SearchBox';
import styles from './Header.module.css';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          feirinha
        </Link>
        <SearchBox />
        <nav aria-label="Principal">
          <CartLink />
        </nav>
      </div>
    </header>
  );
}
