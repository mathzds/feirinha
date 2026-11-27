import type { NextRequest } from 'next/server';
import { suggestProducts } from '@/lib/catalog-client';

/**
 * Autocomplete do campo de busca. O navegador fala com este endpoint, e só o servidor
 * do Next fala com o catalog, que continua fora do alcance do navegador.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (q.length < 2 || q.length > 50) return Response.json({ items: [] });

  try {
    return Response.json(
      { items: await suggestProducts(q) },
      // O mesmo prefixo costuma ser digitado de novo logo em seguida.
      { headers: { 'cache-control': 'private, max-age=30' } },
    );
  } catch {
    // Sem sugestão o campo continua funcionando: Enter ainda leva para a busca.
    return Response.json({ items: [] }, { status: 503 });
  }
}
