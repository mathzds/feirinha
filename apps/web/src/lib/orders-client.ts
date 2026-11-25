import 'server-only';

/**
 * Client do orders-service, só usado no servidor do Next.
 * Na fase 4 isso sai daqui: o web passa a falar só com o BFF (GraphQL).
 */

export interface Order {
  id: string;
  status: 'pending' | 'paid' | 'cancelled';
  customer: { name: string; email: string };
  items: Array<{
    productId: string;
    productName: string;
    unitPriceCents: number;
    quantity: number;
    subtotalCents: number;
  }>;
  totalCents: number;
  currency: 'BRL';
  createdAt: string;
}

export interface PlaceOrderRequest {
  customer: { name: string; email: string };
  items: Array<{ productId: string; quantity: number }>;
}

export class OrdersApiError extends Error {
  override name = 'OrdersApiError';
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TIMEOUT_MS = 5_000;

function baseUrl(): string {
  const url = process.env.ORDERS_URL;
  if (url) return url;
  if (process.env.NODE_ENV === 'production') throw new Error('ORDERS_URL is not set');
  return 'http://localhost:3001';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { code?: string; detail?: string };
    throw new OrdersApiError(res.status, problem.code, problem.detail ?? res.statusText);
  }
  return (await res.json()) as T;
}

export function placeOrder(body: PlaceOrderRequest): Promise<Order> {
  return request<Order>('/orders', { method: 'POST', body: JSON.stringify(body) });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXISTS_TIMEOUT_MS = 1_000;

/**
 * Checagem barata para o proxy: HEAD por chave primária, sem corpo.
 *
 * Só responde false quando o orders confirma que o pedido não existe. Se o orders
 * estiver fora ou lento, deixa a página seguir e mostrar o erro, em vez de dizer
 * ao cliente que o pedido dele não existe.
 */
export async function orderExists(id: string): Promise<boolean> {
  if (!UUID_PATTERN.test(id)) return false;
  try {
    const res = await fetch(`${baseUrl()}/orders/${id}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(EXISTS_TIMEOUT_MS),
    });
    return res.status !== 404;
  } catch {
    return true;
  }
}

export async function getOrder(id: string): Promise<Order | null> {
  try {
    return await request<Order>(`/orders/${encodeURIComponent(id)}`);
  } catch (err) {
    // 400 = id que nem é UUID. Para quem está navegando, é o mesmo que não existir.
    if (err instanceof OrdersApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}
