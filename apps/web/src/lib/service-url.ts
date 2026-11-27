import 'server-only';

type ServiceUrlVar = 'ORDERS_URL' | 'CATALOG_URL';

/**
 * URL de um serviço interno, lida do ambiente na hora do uso (nunca no build).
 * Em desenvolvimento cai no endereço local; em produção a variável é obrigatória,
 * para o servidor não apontar para localhost por engano.
 */
export function serviceUrl(name: ServiceUrlVar, devDefault: string): string {
  const url = process.env[name];
  if (url) return url;
  if (process.env.NODE_ENV === 'production') throw new Error(`${name} is not set`);
  return devDefault;
}
