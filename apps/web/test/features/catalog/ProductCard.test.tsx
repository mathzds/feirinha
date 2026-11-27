import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCartStore } from '@/features/cart/store';
import { ProductCard } from '@/features/catalog/ProductCard';
import type { Product } from '@/types/catalog';

const product: Product = {
  id: '6b09bd3378fcc04552d00c6e',
  slug: 'queijo-minas-meia-cura',
  name: 'Queijo Minas meia cura',
  description: 'Maturado por 22 dias.',
  priceCents: 4200,
  unit: 'peça de 500 g',
  category: 'laticinios',
  attributes: { milk: 'vaca', rawMilk: true, agingDays: 22 },
  producer: { name: 'Queijaria Dois Irmãos', city: 'São Roque de Minas', state: 'MG' },
};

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
