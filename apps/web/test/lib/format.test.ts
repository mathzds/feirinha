import { describe, expect, it } from '@jest/globals';
import { formatPrice } from '@/lib/format';

// Intl usa espaço não separável entre o símbolo e o número.
const normalize = (s: string) => s.replace(/\s/g, ' ');

describe('formatPrice', () => {
  it('formata centavos em reais', () => {
    expect(normalize(formatPrice(4200))).toBe('R$ 42,00');
    expect(normalize(formatPrice(123456))).toBe('R$ 1.234,56');
    expect(normalize(formatPrice(5))).toBe('R$ 0,05');
  });
});
