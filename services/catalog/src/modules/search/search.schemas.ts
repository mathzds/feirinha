import { z } from 'zod';
import { categorySchema } from '../products/products.schemas.ts';
import { PRICE_RANGES } from './search.types.ts';

// Querystring repetida (?category=a&category=b) chega como array; uma só chega como string.
const many = <T extends z.ZodType>(item: T, max: number) =>
  z.preprocess(
    (value: unknown): unknown[] =>
      value === undefined ? [] : Array.isArray(value) ? (value as unknown[]) : [value],
    z.array(item).max(max),
  );

const priceKeys = PRICE_RANGES.map((r) => r.key) as [string, ...string[]];

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined),
  category: many(categorySchema, 5),
  state: many(z.string().regex(/^[A-Z]{2}$/), 27),
  price: many(z.enum(priceKeys), PRICE_RANGES.length),
  sort: z.enum(['relevance', 'price_asc', 'price_desc']).default('relevance'),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

const facetValues = z.array(z.object({ value: z.string(), count: z.number().int() }));

export const searchResponseSchema = z.object({
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
  items: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      priceCents: z.number().int(),
      unit: z.string(),
      category: categorySchema,
      producer: z.object({ name: z.string(), city: z.string(), state: z.string() }),
    }),
  ),
  facets: z.object({ category: facetValues, state: facetValues, price: facetValues }),
});

export const suggestQuerySchema = z.object({
  q: z.string().trim().min(1).max(50),
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

export const suggestResponseSchema = z.object({
  items: z.array(z.object({ slug: z.string(), name: z.string() })),
});
