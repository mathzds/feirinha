export type CheckoutField = 'name' | 'email';

export type CheckoutState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors?: Partial<Record<CheckoutField, string>> }
  | { status: 'success'; orderId: string };

export const initialCheckoutState: CheckoutState = { status: 'idle' };
