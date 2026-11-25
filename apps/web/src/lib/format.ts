const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos como moeda. O valor trafega sempre como inteiro. */
export function formatPrice(cents: number): string {
  return brl.format(cents / 100);
}
