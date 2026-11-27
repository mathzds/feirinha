import type { Metadata } from 'next';
import { Suspense } from 'react';
import { parseSearchQuery } from '@/features/search/model';
import { SearchResults, SearchResultsSkeleton } from '@/features/search/SearchResults';

export const metadata: Metadata = { title: 'Busca' };

// Os parâmetros só existem na hora da requisição: o shell sai pronto e os resultados
// chegam por streaming.
export default function SearchPage({ searchParams }: PageProps<'/busca'>) {
  return (
    <main>
      <Suspense fallback={<SearchResultsSkeleton />}>
        {searchParams.then((params) => (
          <SearchResults query={parseSearchQuery(params)} />
        ))}
      </Suspense>
    </main>
  );
}
