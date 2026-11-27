import { beforeEach, describe, expect, it } from '@jest/globals';
import type { CartProduct } from '@/types/cart';
import {
  MAX_QUANTITY,
  selectItemCount,
  selectSubtotalCents,
  useCartStore,
} from '@/features/cart/store';

const queijo: CartProduct = {
  productId: 'p01',
  slug: 'queijo',
  name: 'Queijo',
  unit: '500 g',
  priceCents: 4200,
};
const mel: CartProduct = {
  productId: 'p02',
  slug: 'mel',
  name: 'Mel',
  unit: '500 g',
  priceCents: 3500,
};

const cart = () => useCartStore.getState();

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ lines: [] });
});

describe('cart store', () => {
  it('soma quantidade quando o mesmo produto é adicionado de novo', () => {
    cart().add(queijo);
    cart().add(queijo, 2);

    expect(cart().lines).toEqual([{ ...queijo, quantity: 3 }]);
  });

  it('calcula itens e subtotal', () => {
    cart().add(queijo, 2);
    cart().add(mel);

    expect(selectItemCount(cart())).toBe(3);
    expect(selectSubtotalCents(cart())).toBe(2 * 4200 + 3500);
  });

  it('remove a linha quando a quantidade chega a zero', () => {
    cart().add(queijo);
    cart().setQuantity('p01', 0);

    expect(cart().lines).toEqual([]);
  });

  it('não passa do limite por item', () => {
    cart().add(queijo, MAX_QUANTITY);
    cart().add(queijo, 5);

    expect(cart().lines[0]?.quantity).toBe(MAX_QUANTITY);
  });

  it('descarta carrinho salvo com os ids antigos (versão 1)', async () => {
    localStorage.setItem(
      'feirinha:cart',
      JSON.stringify({
        state: { lines: [{ ...queijo, productId: 'p01', quantity: 2 }] },
        version: 1,
      }),
    );

    await useCartStore.persist.rehydrate();

    expect(cart().lines).toEqual([]);
  });

  it('persiste no localStorage', () => {
    cart().add(mel);

    const saved = JSON.parse(localStorage.getItem('feirinha:cart') ?? '{}') as {
      state?: { lines?: unknown[] };
    };
    expect(saved.state?.lines).toHaveLength(1);
  });
});
