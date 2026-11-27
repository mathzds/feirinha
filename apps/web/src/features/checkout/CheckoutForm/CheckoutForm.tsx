'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef } from 'react';
import { formatPrice } from '@/lib/format';
import type { CheckoutState } from '@/types/checkout';
import { selectSubtotalCents, useCartHydrated, useCartStore } from '@/features/cart/store';
import { submitCheckout } from '@/features/checkout/actions';
import styles from './CheckoutForm.module.css';

const initialCheckoutState: CheckoutState = { status: 'idle' };

export function CheckoutForm() {
  const router = useRouter();
  const hydrated = useCartHydrated();
  const lines = useCartStore((s) => s.lines);
  const subtotal = useCartStore(selectSubtotalCents);
  const clear = useCartStore((s) => s.clear);
  const [state, formAction, pending] = useActionState(submitCheckout, initialCheckoutState);
  // Uma chave por tentativa de compra: clique duplo ou reenvio do mesmo formulário chegam
  // ao orders com a mesma chave e viram o mesmo pedido (ADR 0009). É gerada no primeiro
  // envio, não no render: no render ela sairia do prerender igual para todo mundo.
  const idempotencyKey = useRef<string | null>(null);
  const submit = (formData: FormData) => {
    idempotencyKey.current ??= crypto.randomUUID();
    formData.set('idempotencyKey', idempotencyKey.current);
    formAction(formData);
  };

  useEffect(() => {
    if (state.status !== 'success') return;
    // Limpa só depois do pedido criado. Se a chamada falhar, o carrinho continua lá.
    clear();
    router.replace(`/pedido/${state.orderId}`);
  }, [state, clear, router]);

  if (!hydrated) return <p>Carregando…</p>;

  if (lines.length === 0 && state.status !== 'success') {
    return (
      <p>
        Seu carrinho está vazio. <Link href="/">Ver produtos</Link>
      </p>
    );
  }

  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined;
  const items = JSON.stringify(
    lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
  );

  return (
    <div className={styles.layout}>
      <form action={submit} className={styles.form} noValidate>
        <input type="hidden" name="items" value={items} />

        <div className={styles.field}>
          <label htmlFor="name">Nome</label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            required
            aria-invalid={fieldErrors?.name ? true : undefined}
            aria-describedby={fieldErrors?.name ? 'name-error' : undefined}
          />
          {fieldErrors?.name && (
            <p id="name-error" className={styles.error}>
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={fieldErrors?.email ? true : undefined}
            aria-describedby={fieldErrors?.email ? 'email-error' : undefined}
          />
          {fieldErrors?.email && (
            <p id="email-error" className={styles.error}>
              {fieldErrors.email}
            </p>
          )}
        </div>

        {state.status === 'error' && (
          <p role="alert" className={styles.alert}>
            {state.message}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={pending}>
          {pending ? 'Enviando…' : 'Confirmar pedido'}
        </button>
      </form>

      <aside className={styles.summary} aria-label="Resumo do pedido">
        <ul>
          {lines.map((line) => (
            <li key={line.productId}>
              <span>
                {line.quantity}× {line.name}
              </span>
              <span>{formatPrice(line.priceCents * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <p>
          Subtotal <strong>{formatPrice(subtotal)}</strong>
        </p>
      </aside>
    </div>
  );
}
