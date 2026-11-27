import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CatalogUnavailableError,
  createHttpCatalogGateway,
} from '../../src/catalog/http-catalog-gateway.ts';

type Handler = (req: IncomingMessage, res: ServerResponse, body: string) => void;

let server: Server | undefined;

/** Sobe um servidor HTTP de verdade numa porta livre, no lugar do catalog. */
async function fakeCatalog(handler: Handler): Promise<string> {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => handler(req, res, body));
  });
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

const json = (res: ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
};

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe('createHttpCatalogGateway', () => {
  it('consulta o lookup do catalog e devolve os produtos por id', async () => {
    let received: { method?: string; url?: string; body?: unknown } = {};
    const baseUrl = await fakeCatalog((req, res, body) => {
      received = { method: req.method, url: req.url, body: JSON.parse(body) };
      json(res, 200, {
        items: [{ id: 'a1', name: 'Mel', priceCents: 3500, slug: 'mel', category: 'mercearia' }],
      });
    });

    const found = await createHttpCatalogGateway({ baseUrl }).findByIds(['a1', 'nao-existe']);

    expect(received).toEqual({
      method: 'POST',
      url: '/products/lookup',
      body: { ids: ['a1', 'nao-existe'] },
    });
    expect([...found.values()]).toEqual([{ id: 'a1', name: 'Mel', priceCents: 3500 }]);
  });

  it('vira 503 quando o catalog responde erro', async () => {
    const baseUrl = await fakeCatalog((_req, res) => json(res, 500, { code: 'INTERNAL_ERROR' }));

    const attempt = createHttpCatalogGateway({ baseUrl }).findByIds(['a1']);

    await expect(attempt).rejects.toBeInstanceOf(CatalogUnavailableError);
    await expect(attempt).rejects.toMatchObject({ statusCode: 503 });
  });

  it('vira 503 quando o catalog não responde dentro do timeout', async () => {
    const baseUrl = await fakeCatalog(() => {
      // nunca responde
    });

    const attempt = createHttpCatalogGateway({ baseUrl, timeoutMs: 100 }).findByIds(['a1']);

    await expect(attempt).rejects.toBeInstanceOf(CatalogUnavailableError);
  });

  it('recusa resposta com preço inválido em vez de cobrar errado', async () => {
    const baseUrl = await fakeCatalog((_req, res) =>
      json(res, 200, { items: [{ id: 'a1', name: 'Mel', priceCents: '35.00' }] }),
    );

    await expect(createHttpCatalogGateway({ baseUrl }).findByIds(['a1'])).rejects.toBeInstanceOf(
      CatalogUnavailableError,
    );
  });

  it('vira 503 quando o catalog está fora do ar', async () => {
    const gateway = createHttpCatalogGateway({ baseUrl: 'http://127.0.0.1:1' });

    await expect(gateway.findByIds(['a1'])).rejects.toBeInstanceOf(CatalogUnavailableError);
  });
});
