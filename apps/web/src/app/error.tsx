'use client';

import styles from './error.module.css';

/** Erro ao renderizar uma página (o catalog fora do ar, por exemplo). */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className={styles.error}>
      <h1>Não foi possível carregar esta página</h1>
      <p>Pode ser uma instabilidade passageira. Tente de novo em alguns segundos.</p>
      <button type="button" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
