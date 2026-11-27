import type { Logger } from '@feirinha/service-kit';
import { describe, expect, it, vi } from 'vitest';
import type { ProductsRepository } from '../../src/modules/products/products.repository.ts';
import { createProductsService } from '../../src/modules/products/products.service.ts';
import type { Product, ProductInput } from '../../src/modules/products/products.types.ts';
import type { SearchIndex } from '../../src/modules/search/search.types.ts';

const input: ProductInput = {
  slug: 'mel',
  name: 'Mel',
  description: 'Mel silvestre',
  priceCents: 3500,
  unit: 'pote',
  category: 'mercearia',
  attributes: { ingredients: ['mel'] },
  producer: { name: 'Apiário', city: 'Atibaia', state: 'SP' },
  active: true,
};

function setup(syncImpl: SearchIndex['sync']) {
  const saved: Product = { ...input, id: 'a1', createdAt: new Date(), updatedAt: new Date() };
  const repository = {
    create: vi.fn(() => Promise.resolve(saved)),
    replace: vi.fn(() => Promise.resolve({ previous: saved, current: saved })),
  } as unknown as ProductsRepository;
  const sync = vi.fn(syncImpl);
  const logError = vi.fn();
  const search = { sync } as unknown as SearchIndex;
  const logger = { error: logError } as unknown as Logger;
  return { service: createProductsService({ repository, search, logger }), sync, logError, saved };
}

describe('dual-write do produto na busca', () => {
  it('indexa o produto depois de gravar no Mongo', async () => {
    const { service, sync, saved } = setup(() => Promise.resolve());

    await service.create(input);

    expect(sync).toHaveBeenCalledWith(saved);
  });

  it('não falha a escrita quando a busca cai, mas registra no log', async () => {
    const { service, logError, saved } = setup(() => Promise.reject(new Error('opensearch down')));

    await expect(service.create(input)).resolves.toEqual(saved);
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'a1' }),
      expect.stringContaining('out of date in search'),
    );
  });
});
