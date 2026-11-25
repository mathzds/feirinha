import { type NextRequest, NextResponse } from 'next/server';
import { getProductBySlug } from '@/features/catalog/catalog';
import { orderExists } from '@/lib/orders-client';

/**
 * Com Cache Components, a página manda o shell (e o status 200) antes de saber se o
 * produto ou o pedido existe. O notFound() dentro dela mostra a tela certa, mas o status
 * já foi enviado. Por isso a existência é checada aqui, antes de renderizar.
 * Ver docs/adr/0004-status-404-com-cache-components.md.
 */

// Pastas que começam com "_" não viram rota no App Router. Este caminho nunca casa
// com uma página, então o Next renderiza o app/not-found.tsx.
const NOT_FOUND_PATH = '/_nao-encontrado';

export const config = {
  matcher: ['/produto/:slug', '/pedido/:id'],
};

export async function proxy(request: NextRequest) {
  const [, section, rawId = ''] = request.nextUrl.pathname.split('/');
  const id = safeDecode(rawId);

  const exists =
    id !== null &&
    (section === 'produto' ? getProductBySlug(id) !== undefined : await orderExists(id));

  if (!exists) {
    return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { status: 404 });
  }
  return NextResponse.next();
}

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
