'use server';

import { z } from 'zod';
import { OrdersApiError, placeOrder } from '@/lib/orders-client';
import type { CheckoutState } from '@/types/checkout';

// Server Action é um endpoint público: valida tudo de novo aqui, mesmo com o form validado.
const customerSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(120),
  email: z.email('Informe um e-mail válido.'),
});

const itemsSchema = z
  .array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(99) }))
  .min(1, 'Seu carrinho está vazio.');

function parseItems(raw: FormDataEntryValue | null) {
  try {
    return itemsSchema.safeParse(JSON.parse(String(raw ?? '[]')));
  } catch {
    return itemsSchema.safeParse(null);
  }
}

export async function submitCheckout(
  _previous: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const customer = customerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
  });
  if (!customer.success) {
    const { fieldErrors } = z.flattenError(customer.error);
    return {
      status: 'error',
      message: 'Confira os campos destacados.',
      fieldErrors: { name: fieldErrors.name?.[0], email: fieldErrors.email?.[0] },
    };
  }

  const items = parseItems(formData.get('items'));
  if (!items.success) {
    return { status: 'error', message: 'Seu carrinho está vazio ou inválido.' };
  }

  // Gerada pelo formulário uma vez por tentativa. Inválida, o pedido segue sem ela.
  const key = z.uuid().safeParse(formData.get('idempotencyKey'));
  const idempotencyKey = key.success ? key.data : undefined;
  if (!key.success) {
    console.warn('checkout without a valid idempotency key');
  }

  try {
    const order = await placeOrder(
      { customer: customer.data, items: items.data },
      { idempotencyKey },
    );
    return { status: 'success', orderId: order.id };
  } catch (err) {
    if (err instanceof OrdersApiError && err.code === 'IDEMPOTENCY_IN_PROGRESS') {
      return {
        status: 'error',
        message: 'Seu pedido já está sendo processado. Aguarde um instante e confira seus pedidos.',
      };
    }
    if (err instanceof OrdersApiError && err.code === 'UNKNOWN_PRODUCTS') {
      return {
        status: 'error',
        message: 'Algum produto do carrinho não está mais disponível. Revise o carrinho.',
      };
    }
    console.error('checkout failed', err);
    return { status: 'error', message: 'Não foi possível fechar o pedido agora. Tente de novo.' };
  }
}
