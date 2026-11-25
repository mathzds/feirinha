import { products } from '@feirinha/catalog-seed';
import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCartStore } from '@/features/cart/store';
import { ProductCard } from '@/features/catalog/ProductCard';

const product = products[0]!;

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ lines: [] });
});

describe('<ProductCard />', () => {
  it('mostra nome, produtor e link para a página do produto', () => {
    render(<ProductCard product={product} />);

    const card = screen.getByRole('article', { name: product.name });
    expect(card).toHaveTextContent(product.producer.name);
    expect(screen.getByRole('link', { name: new RegExp(product.name) })).toHaveAttribute(
      'href',
      `/produto/${product.slug}`,
    );
  });

  it('adiciona o produto ao carrinho e dá feedback', async () => {
    const user = userEvent.setup();
    render(<ProductCard product={product} />);

    await user.click(screen.getByRole('button', { name: `Adicionar ${product.name} ao carrinho` }));

    expect(useCartStore.getState().lines).toEqual([
      expect.objectContaining({ productId: product.id, quantity: 1 }),
    ]);
    expect(screen.getByRole('button', { name: /adicionar/i })).toHaveTextContent('Adicionado');
  });
});
