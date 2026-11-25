import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Imagem Docker enxuta: só o servidor e as dependências que ele usa.
  output: 'standalone',
  // O seed é TypeScript puro, sem build. O Next transpila na hora.
  transpilePackages: ['@feirinha/catalog-seed'],
  poweredByHeader: false,
};

export default nextConfig;
