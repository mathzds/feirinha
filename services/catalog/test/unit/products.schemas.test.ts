import { describe, expect, it } from 'vitest';
import { productInputSchema } from '../../src/modules/products/products.schemas.ts';
import { seedProducts } from '../../src/seed/products.ts';

const queijo = {
  slug: 'queijo-teste',
  name: 'Queijo teste',
  description: 'Descrição',
  priceCents: 1000,
  unit: '500 g',
  category: 'laticinios',
  attributes: { milk: 'cabra', rawMilk: true, agingDays: 30 },
  producer: { name: 'Produtor', city: 'Cidade', state: 'MG' },
} as const;

describe('productInputSchema', () => {
  it('aceita todos os produtos do seed', () => {
    for (const product of seedProducts) {
      expect(() => productInputSchema.parse(product), product.slug).not.toThrow();
    }
  });

  it('marca produto como ativo por padrão', () => {
    expect(productInputSchema.parse(queijo).active).toBe(true);
  });

  it('valida os atributos pela categoria do produto', () => {
    // Torra é atributo de bebida, não de laticínio.
    const result = productInputSchema.safeParse({
      ...queijo,
      attributes: { milk: 'vaca', rawMilk: false, roast: 'media' },
    });

    expect(result.success).toBe(false);
  });

  it('exige os atributos obrigatórios da categoria', () => {
    const result = productInputSchema.safeParse({ ...queijo, attributes: { milk: 'vaca' } });

    expect(result.success).toBe(false);
  });

  it('aceita o mesmo produto em outra categoria com os atributos dela', () => {
    const result = productInputSchema.safeParse({
      ...queijo,
      category: 'bebidas',
      attributes: { alcoholic: false, roast: 'escura' },
    });

    expect(result.success).toBe(true);
  });

  it.each([
    ['slug com maiúscula', { slug: 'Queijo' }],
    ['preço zero', { priceCents: 0 }],
    ['preço com centavos fracionados', { priceCents: 10.5 }],
    ['UF minúscula', { producer: { ...queijo.producer, state: 'mg' } }],
    ['categoria inexistente', { category: 'eletronicos' }],
  ])('recusa %s', (_case, override) => {
    expect(productInputSchema.safeParse({ ...queijo, ...override }).success).toBe(false);
  });
});
