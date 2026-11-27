import { z } from 'zod';

/**
 * Cada categoria tem atributos próprios. É isso que faz um banco de documentos
 * caber aqui: o produto é um documento só, sem tabela de atributos genérica
 * nem uma coluna nula para cada atributo de cada categoria (ADR 0006).
 */
const attributesByCategory = {
  laticinios: z.strictObject({
    milk: z.enum(['vaca', 'cabra', 'bufala', 'ovelha']),
    rawMilk: z.boolean(),
    agingDays: z.number().int().min(0).max(3650).optional(),
  }),
  mercearia: z.strictObject({
    ingredients: z.array(z.string().trim().min(1).max(60)).min(1).max(30),
    sugarFree: z.boolean().optional(),
  }),
  hortifruti: z.strictObject({
    organic: z.boolean(),
    seasonal: z.boolean(),
  }),
  padaria: z.strictObject({
    naturalFermentation: z.boolean(),
    flour: z.string().trim().min(2).max(60),
    glutenFree: z.boolean(),
  }),
  bebidas: z.strictObject({
    alcoholic: z.boolean(),
    roast: z.enum(['clara', 'media', 'escura']).optional(),
    altitudeMeters: z.number().int().min(0).max(5000).optional(),
  }),
};

export const CATEGORIES = Object.keys(attributesByCategory) as Array<
  keyof typeof attributesByCategory
>;
export const categorySchema = z.enum(CATEGORIES);

const baseFields = {
  slug: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use letras minúsculas, números e hífens'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(2000),
  /** Centavos de BRL. */
  priceCents: z.number().int().positive().max(10_000_000),
  unit: z.string().trim().min(1).max(60),
  producer: z.object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    state: z.string().regex(/^[A-Z]{2}$/, 'sigla da UF, como MG'),
  }),
  /** Produto inativo some da vitrine e não pode ser comprado. */
  active: z.boolean().default(true),
};

/** Corpo de criação e de substituição de produto. */
export const productInputSchema = z.discriminatedUnion('category', [
  z.object({
    ...baseFields,
    category: z.literal('laticinios'),
    attributes: attributesByCategory.laticinios,
  }),
  z.object({
    ...baseFields,
    category: z.literal('mercearia'),
    attributes: attributesByCategory.mercearia,
  }),
  z.object({
    ...baseFields,
    category: z.literal('hortifruti'),
    attributes: attributesByCategory.hortifruti,
  }),
  z.object({
    ...baseFields,
    category: z.literal('padaria'),
    attributes: attributesByCategory.padaria,
  }),
  z.object({
    ...baseFields,
    category: z.literal('bebidas'),
    attributes: attributesByCategory.bebidas,
  }),
]);

const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/, 'id inválido');

const metaFields = z.object({
  id: objectIdSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const productResponseSchema = productInputSchema.and(metaFields);

export const productParamsSchema = z.object({ id: objectIdSchema });
export const slugParamsSchema = z.object({ slug: baseFields.slug });

export const listQuerySchema = z.object({
  category: categorySchema.optional(),
  cursor: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const listResponseSchema = z.object({
  items: z.array(productResponseSchema),
  /** Passe como `cursor` para buscar a próxima página. null quando acabou. */
  nextCursor: objectIdSchema.nullable(),
});

export const lookupBodySchema = z.object({
  // Ids desconhecidos ou malformados são só ignorados: quem pergunta quer saber o que existe.
  ids: z.array(z.string().max(64)).min(1).max(100),
});

export const lookupResponseSchema = z.object({ items: z.array(productResponseSchema) });
