/**
 * Como o web enxerga o catálogo.
 *
 * Hoje os dados vêm do @feirinha/catalog-seed, na fase 2 do catalog-service e na fase 4
 * do BFF. O tipo pertence ao web: se a fonte mudar de formato, o erro de compilação
 * aparece em features/catalog/catalog.ts, que é a fronteira, e não espalhado pelas páginas.
 */

export type ProductCategory = 'laticinios' | 'mercearia' | 'hortifruti' | 'padaria' | 'bebidas';

export interface Producer {
  name: string;
  city: string;
  /** Sigla da UF, como "MG". */
  state: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Preço em centavos de BRL. Dinheiro nunca é float. */
  priceCents: number;
  /** Como o produto é vendido, por exemplo "pote de 500 g". */
  unit: string;
  category: ProductCategory;
  producer: Producer;
}
