import Link from 'next/link';
import { categoryLabel, isCategory } from '@/features/catalog/model';
import { ProductCard } from '@/features/catalog/ProductCard';
import { search } from '@/features/search/data';
import { priceLabels, searchHref, sortLabels, toggleFacet } from '@/features/search/model';
import { CatalogApiError } from '@/lib/catalog-client';
import type {
  FacetValue,
  PriceRangeKey,
  SearchQuery,
  SearchResult,
  SearchSort,
} from '@/types/search';
import styles from './SearchResults.module.css';

/** Busca no catalog e mostra resultados, facetas e paginação. Use dentro de <Suspense>. */
export async function SearchResults({ query }: { query: SearchQuery }) {
  let result: SearchResult;
  try {
    result = await search(query);
  } catch (err) {
    // A busca é um serviço à parte. Fora do ar, a página avisa e o resto do site segue.
    if (err instanceof CatalogApiError && err.status === 503) {
      return (
        <p role="alert" className={styles.notice}>
          A busca está indisponível agora. Tente de novo em alguns instantes ou{' '}
          <Link href="/">veja todos os produtos</Link>.
        </p>
      );
    }
    throw err;
  }

  const heading = query.q ? `Resultados para “${query.q}”` : 'Todos os produtos';
  const pages = Math.max(1, Math.ceil(result.total / result.limit));

  return (
    <div className={styles.layout}>
      <aside className={styles.facets} aria-label="Filtros">
        <FacetGroup
          title="Categoria"
          values={result.facets.category}
          selected={query.categories}
          label={(v) => (isCategory(v) ? categoryLabel(v) : v)}
          href={(v) =>
            searchHref(
              query,
              toggleFacet(query, 'categories', v as SearchQuery['categories'][number]),
            )
          }
        />
        <FacetGroup
          title="Estado"
          values={result.facets.state}
          selected={query.states}
          label={(v) => v}
          href={(v) => searchHref(query, toggleFacet(query, 'states', v))}
        />
        <FacetGroup
          title="Preço"
          values={result.facets.price}
          selected={query.prices}
          label={(v) => priceLabels[v as PriceRangeKey] ?? v}
          href={(v) => searchHref(query, toggleFacet(query, 'prices', v as PriceRangeKey))}
        />
      </aside>

      <section className={styles.results} aria-labelledby="results-heading">
        <div className={styles.toolbar}>
          <div>
            <h1 id="results-heading">{heading}</h1>
            <p className={styles.count} data-testid="search-total">
              {result.total === 1 ? '1 produto' : `${result.total} produtos`}
            </p>
          </div>
          <nav aria-label="Ordenar" className={styles.sort}>
            {(Object.keys(sortLabels) as SearchSort[]).map((sort) => (
              <Link
                key={sort}
                href={searchHref(query, { sort })}
                aria-current={query.sort === sort ? 'true' : undefined}
              >
                {sortLabels[sort]}
              </Link>
            ))}
          </nav>
        </div>

        {result.items.length === 0 ? (
          <p className={styles.notice}>
            Nada encontrado. Tente outra palavra ou <Link href="/busca">limpe os filtros</Link>.
          </p>
        ) : (
          <div className={styles.grid}>
            {result.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Paginação" className={styles.pagination}>
            {query.page > 1 && (
              <Link href={searchHref(query, { page: query.page - 1 })}>← Anterior</Link>
            )}
            <span>
              Página {query.page} de {pages}
            </span>
            {query.page < pages && (
              <Link href={searchHref(query, { page: query.page + 1 })}>Próxima →</Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}

interface FacetGroupProps {
  title: string;
  values: FacetValue[];
  selected: readonly string[];
  label: (value: string) => string;
  href: (value: string) => string;
}

function FacetGroup({ title, values, selected, label, href }: FacetGroupProps) {
  // Valor sem resultado some, a não ser que esteja marcado: dá para desmarcar.
  const visible = values.filter((v) => v.count > 0 || selected.includes(v.value));
  if (visible.length === 0) return null;

  return (
    <fieldset className={styles.group}>
      <legend>{title}</legend>
      <ul>
        {visible.map((v) => {
          const isSelected = selected.includes(v.value);
          return (
            <li key={v.value}>
              <Link
                href={href(v.value)}
                className={styles.facet}
                data-selected={isSelected || undefined}
              >
                <span aria-hidden className={styles.check} />
                {label(v.value)}
                <span className={styles.facetCount}>{v.count}</span>
                {isSelected && <span className={styles.srOnly}> (filtro ativo)</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function SearchResultsSkeleton() {
  return <div className={styles.skeleton} aria-busy="true" aria-label="Buscando produtos" />;
}
