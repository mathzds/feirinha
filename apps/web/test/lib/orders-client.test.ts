/**
 * @jest-environment node
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { placeOrder } from '@/lib/orders-client';

const body = {
  customer: { name: 'Maria', email: 'maria@example.com' },
  items: [{ productId: '6b09bd3378fcc04552d00c6e', quantity: 1 }],
};

let fetchMock: jest.Mock<typeof fetch>;

beforeEach(() => {
  fetchMock = jest.fn<typeof fetch>(() =>
    Promise.resolve(new Response(JSON.stringify({ id: 'o1' }), { status: 201 })),
  );
  global.fetch = fetchMock;
});

afterEach(() => {
  jest.restoreAllMocks();
});

const sentHeaders = () => new Headers(fetchMock.mock.calls[0]?.[1]?.headers);

describe('placeOrder', () => {
  it('manda a chave de idempotência no header', async () => {
    await placeOrder(body, { idempotencyKey: '3f1c7c2e-9a51-4b0e-a2f4-7d7d8c1c2b10' });

    expect(sentHeaders().get('idempotency-key')).toBe('3f1c7c2e-9a51-4b0e-a2f4-7d7d8c1c2b10');
    expect(sentHeaders().get('content-type')).toBe('application/json');
  });

  it('sem chave, não manda o header', async () => {
    await placeOrder(body);

    expect(sentHeaders().has('idempotency-key')).toBe(false);
  });
});
