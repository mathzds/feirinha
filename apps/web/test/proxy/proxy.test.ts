/**
 * @jest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';
import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { config, proxy } from '@/proxy';

const ORDER_ID = '01a21477-5e9f-7a98-acdf-0c04d9e9e98b';
const request = (path: string) => new NextRequest(`http://localhost:3000${path}`);

let fetchMock: jest.Mock<typeof fetch>;

beforeEach(() => {
  fetchMock = jest.fn<typeof fetch>();
  global.fetch = fetchMock;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('proxy: matcher', () => {
  it.each([
    ['/produto/mel-silvestre', true],
    [`/pedido/${ORDER_ID}`, true],
    ['/', false],
    ['/carrinho', false],
    ['/checkout', false],
  ])('%s → %s', (url, matches) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(matches);
  });
});

describe('proxy: produto', () => {
  it('deixa passar produto do catálogo', async () => {
    const res = await proxy(request('/produto/mel-silvestre'));

    expect(isRewrite(res)).toBe(false);
    expect(res.status).toBe(200);
  });

  it('responde 404 para produto que não existe', async () => {
    const res = await proxy(request('/produto/nao-existe'));

    expect(res.status).toBe(404);
    expect(getRewrittenUrl(res)).toMatch(/\/_nao-encontrado$/);
  });

  it('responde 404 para slug com encoding inválido', async () => {
    const res = await proxy(request('/produto/%E0%A4%A'));

    expect(res.status).toBe(404);
  });
});

describe('proxy: pedido', () => {
  it('responde 404 sem chamar o orders quando o id nem é UUID', async () => {
    const res = await proxy(request('/pedido/123'));

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('responde 404 quando o orders diz que o pedido não existe', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const res = await proxy(request(`/pedido/${ORDER_ID}`));

    expect(res.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/orders/${ORDER_ID}`),
      expect.objectContaining({ method: 'HEAD' }),
    );
  });

  it('deixa passar quando o pedido existe', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    const res = await proxy(request(`/pedido/${ORDER_ID}`));

    expect(isRewrite(res)).toBe(false);
  });

  it('deixa passar quando o orders está fora, para a página mostrar o erro', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const res = await proxy(request(`/pedido/${ORDER_ID}`));

    expect(isRewrite(res)).toBe(false);
  });
});
