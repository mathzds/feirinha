import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Imagem Docker enxuta: só o servidor e as dependências que ele usa.
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
