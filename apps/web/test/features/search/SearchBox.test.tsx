import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SearchBox as SearchBoxComponent } from '@/features/search/SearchBox';

const mockPush = jest.fn();
let SearchBox: typeof SearchBoxComponent;

beforeAll(async () => {
  // O roteador do App Router só existe dentro do Next. doMock + import dinâmico garante
  // que o componente carregue já com o mock, sem depender de o jest.mock ser içado.
  jest.doMock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
  ({ SearchBox } = await import('@/features/search/SearchBox'));
});

const suggestions = [
  { slug: 'cafe-torra-media', name: 'Café especial torra média' },
  { slug: 'cafe-torra-escura', name: 'Café torra escura' },
];

let fetchMock: jest.Mock<(url: string, init?: RequestInit) => Promise<unknown>>;

beforeEach(() => {
  mockPush.mockReset();
  fetchMock = jest.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({ items: suggestions }) }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
});

const input = () => screen.getByRole('combobox', { name: 'Buscar produtos' });

describe('<SearchBox />', () => {
  it('mostra sugestões depois de duas letras', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);

    await user.type(input(), 'c');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    await user.type(input(), 'a');
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(input()).toHaveAttribute('aria-expanded', 'true');
    expect(fetchMock).toHaveBeenCalledWith('/api/sugestoes?q=ca', expect.anything());
  });

  it('navega pelas sugestões com as setas e abre o produto com Enter', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);

    await user.type(input(), 'caf');
    await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}{ArrowDown}');

    expect(screen.getByRole('option', { name: 'Café torra escura' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{Enter}');
    expect(mockPush).toHaveBeenCalledWith('/produto/cafe-torra-escura');
  });

  it('fecha a lista com Esc', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);

    await user.type(input(), 'caf');
    await screen.findAllByRole('option');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input()).toHaveAttribute('aria-expanded', 'false');
  });

  it('busca o texto digitado quando nenhuma sugestão foi escolhida', async () => {
    const user = userEvent.setup();
    render(<SearchBox />);

    await user.type(input(), 'queijo de cabra{Enter}');

    expect(mockPush).toHaveBeenCalledWith('/busca?q=queijo+de+cabra');
  });
});
