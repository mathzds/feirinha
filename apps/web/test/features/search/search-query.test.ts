import { describe, expect, it } from '@jest/globals';
import {
  parseSearchQuery,
  searchHref,
  toCatalogParams,
  toggleFacet,
} from '@/features/search/model';

describe('parseSearchQuery', () => {
  it('lê texto, filtros repetidos, ordem e página', () => {
    const query = parseSearchQuery({
      q: '  queijo  ',
      category: ['laticinios', 'bebidas'],
      state: 'MG',
      price: '0-2000',
      sort: 'price_asc',
      page: '2',
    });

    expect(query).toEqual({
      q: 'queijo',
      categories: ['laticinios', 'bebidas'],
      states: ['MG'],
      prices: ['0-2000'],
      sort: 'price_asc',
      page: 2,
    });
  });

  it('descarta valores inválidos em vez de quebrar a página', () => {
    const query = parseSearchQuery({
      category: ['eletronicos', 'laticinios', 'laticinios'],
      state: ['mg', 'SP'],
      price: 'barato',
      sort: 'aleatorio',
      page: '-3',
    });

    expect(query).toEqual({
      q: undefined,
      categories: ['laticinios'],
      states: ['SP'],
      prices: [],
      sort: 'relevance',
      page: 1,
    });
  });
});

describe('links da busca', () => {
  const base = parseSearchQuery({ q: 'mel', category: 'mercearia', page: '3' });

  it('liga e desliga um valor de faceta, voltando para a página 1', () => {
    const on = searchHref(base, toggleFacet(base, 'states', 'SP'));
    const off = searchHref(base, toggleFacet(base, 'categories', 'mercearia'));

    expect(on).toBe('/busca?q=mel&category=mercearia&state=SP');
    expect(off).toBe('/busca?q=mel');
  });

  it('deixa a ordem padrão e a página 1 fora da URL', () => {
    expect(searchHref(base, { sort: 'relevance' })).toBe('/busca?q=mel&category=mercearia');
    expect(searchHref(base, { page: 4 })).toBe('/busca?q=mel&category=mercearia&page=4');
  });

  it('manda tudo explícito para o catalog', () => {
    expect(toCatalogParams(base).toString()).toBe(
      'q=mel&category=mercearia&sort=relevance&page=3&limit=24',
    );
  });
});
