import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { ProductAttributes } from '@/features/catalog/ProductAttributes';
import type { Product } from '@/types/catalog';

const base = {
  id: '6b09bd3378fcc04552d00c6e',
  slug: 'produto',
  name: 'Produto',
  description: 'Descrição',
  priceCents: 1000,
  unit: 'unidade',
  producer: { name: 'Produtor', city: 'Cidade', state: 'MG' },
};

const items = () => screen.getAllByRole('listitem').map((li) => li.textContent);

describe('<ProductAttributes />', () => {
  it('descreve um laticínio', () => {
    const queijo: Product = {
      ...base,
      category: 'laticinios',
      attributes: { milk: 'bufala', rawMilk: true, agingDays: 22 },
    };

    render(<ProductAttributes product={queijo} />);

    expect(items()).toEqual(['Leite de búfala', 'Leite cru', 'Maturado por 22 dias']);
  });

  it('descreve um café', () => {
    const cafe: Product = {
      ...base,
      category: 'bebidas',
      attributes: { alcoholic: false, roast: 'media', altitudeMeters: 1200 },
    };

    render(<ProductAttributes product={cafe} />);

    expect(items()).toEqual(['Torra média', 'Cultivado a 1.200 m']);
  });

  it('não renderiza nada quando não há o que dizer', () => {
    const ovos: Product = {
      ...base,
      category: 'hortifruti',
      attributes: { organic: false, seasonal: false },
    };

    const { container } = render(<ProductAttributes product={ovos} />);

    expect(container).toBeEmptyDOMElement();
  });
});
