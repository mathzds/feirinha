import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

export const MAX_QUANTITY = 99;

/**
 * O preço fica aqui só para exibir o subtotal. Quem define o valor cobrado
 * é o orders-service, que reprecifica tudo pelo catálogo.
 */
export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  priceCents: number;
  quantity: number;
}

export type CartProduct = Omit<CartLine, 'quantity'>;

interface CartState {
  lines: CartLine[];
  add: (product: CartProduct, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

// No servidor não existe window.localStorage. Tocar no global do Node 26 só gera warning.
const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const clamp = (n: number) => Math.min(Math.max(Math.trunc(n), 0), MAX_QUANTITY);

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (product, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.productId === product.productId);
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.productId === product.productId
                  ? { ...l, quantity: clamp(l.quantity + quantity) }
                  : l,
              ),
            };
          }
          return { lines: [...state.lines, { ...product, quantity: clamp(quantity) }] };
        }),
      setQuantity: (productId, quantity) =>
        set((state) => ({
          lines: state.lines
            .map((l) => (l.productId === productId ? { ...l, quantity: clamp(quantity) } : l))
            .filter((l) => l.quantity > 0),
        })),
      remove: (productId) =>
        set((state) => ({ lines: state.lines.filter((l) => l.productId !== productId) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: 'feirinha:cart',
      version: 1,
      storage: createJSONStorage(() =>
        typeof window === 'undefined' ? serverStorage : window.localStorage,
      ),
      partialize: (state) => ({ lines: state.lines }),
      // O servidor não tem localStorage. Reidratar só no cliente, depois do primeiro
      // render, evita diferença entre o HTML do servidor e o do cliente.
      skipHydration: true,
    },
  ),
);

export const selectItemCount = (state: CartState) =>
  state.lines.reduce((count, line) => count + line.quantity, 0);

export const selectSubtotalCents = (state: CartState) =>
  state.lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);

/** true depois que o carrinho foi lido do localStorage. Antes disso, não dá para dizer que está vazio. */
export function useCartHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useCartStore.persist.onFinishHydration(onChange),
    () => useCartStore.persist.hasHydrated(),
    () => false,
  );
}
