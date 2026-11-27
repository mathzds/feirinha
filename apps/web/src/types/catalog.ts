/**
 * Como o web enxerga o catálogo: espelha as respostas do catalog-service.
 * Na fase 4 estes tipos passam a vir do schema GraphQL do BFF.
 */

export interface Producer {
  name: string;
  city: string;
  /** Sigla da UF, como "MG". */
  state: string;
}

export interface DairyAttributes {
  milk: 'vaca' | 'cabra' | 'bufala' | 'ovelha';
  rawMilk: boolean;
  agingDays?: number;
}

export interface PantryAttributes {
  ingredients: string[];
  sugarFree?: boolean;
}

export interface ProduceAttributes {
  organic: boolean;
  seasonal: boolean;
}

export interface BakeryAttributes {
  naturalFermentation: boolean;
  flour: string;
  glutenFree: boolean;
}

export interface DrinkAttributes {
  alcoholic: boolean;
  roast?: 'clara' | 'media' | 'escura';
  altitudeMeters?: number;
}

interface ProductBase {
  /** Id do catalog (ObjectId em hexadecimal). É o que o orders recebe no pedido. */
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Preço em centavos de BRL. Dinheiro nunca é float. */
  priceCents: number;
  /** Como o produto é vendido, por exemplo "pote de 500 g". */
  unit: string;
  producer: Producer;
}

/** Cada categoria traz os próprios atributos. O `category` diz qual formato `attributes` tem. */
export type Product =
  | (ProductBase & { category: 'laticinios'; attributes: DairyAttributes })
  | (ProductBase & { category: 'mercearia'; attributes: PantryAttributes })
  | (ProductBase & { category: 'hortifruti'; attributes: ProduceAttributes })
  | (ProductBase & { category: 'padaria'; attributes: BakeryAttributes })
  | (ProductBase & { category: 'bebidas'; attributes: DrinkAttributes });

export type ProductCategory = Product['category'];

/** O suficiente para um card: é o que a busca devolve, e um Product completo também serve. */
export type ProductSummary = Pick<
  Product,
  'id' | 'slug' | 'name' | 'priceCents' | 'unit' | 'category' | 'producer'
>;
