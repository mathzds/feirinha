import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { CartView } from '@/features/cart/CartView';
import { useCartStore } from '@/features/cart/store';

const normalize = (s: string | null | undefined) => (s ?? '').replace(/\s/g, ' ');

beforeEach(async () => {
  localStorage.clear();
  await act(() => useCartStore.persist.rehydrate());
  act(() => {
    useCartStore.setState({
      lines: [
        {
          productId: 'p01',
          slug: 'queijo',
          name: 'Queijo',
          unit: '500 g',
          priceCents: 4200,
          quantity: 1,
        },
        {
          productId: 'p02',
          slug: 'mel',
          name: 'Mel',
          unit: '500 g',
          priceCents: 3500,
          quantity: 2,
        },
      ],
    });
  });
});

describe('<CartView />', () => {
  it('mostra os itens e o subtotal', () => {
    render(<CartView />);

    expect(screen.getByRole('link', { name: 'Queijo' })).toBeInTheDocument();
    expect(normalize(screen.getByTestId('cart-subtotal').textContent)).toBe('R$ 112,00');
  });

  it('atualiza o subtotal ao mudar a quantidade', async () => {
    const user = userEvent.setup();
    render(<CartView />);

    await user.click(screen.getByRole('button', { name: 'Aumentar Queijo' }));

    expect(normalize(screen.getByTestId('cart-subtotal').textContent)).toBe('R$ 154,00');
  });

  it('mostra o estado vazio depois de remover tudo', async () => {
    const user = userEvent.setup();
    render(<CartView />);

    await user.click(screen.getByRole('button', { name: 'Remover Queijo' }));
    await user.click(screen.getByRole('button', { name: 'Remover Mel' }));

    expect(screen.getByText('Seu carrinho está vazio.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Finalizar compra' })).not.toBeInTheDocument();
  });
});
