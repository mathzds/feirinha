import type { Customer } from './order';

export type CheckoutField = keyof Customer;

/** Estado devolvido pela Server Action de checkout para o formulário. */
export type CheckoutState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors?: Partial<Record<CheckoutField, string>> }
  | { status: 'success'; orderId: string };
