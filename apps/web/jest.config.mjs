import nextJest from 'next/jest.js';

// Usa o compilador do Next (SWC), lê next.config e .env, e respeita transpilePackages.
const createJestConfig = nextJest({ dir: './' });

export default createJestConfig({
  testEnvironment: 'jsdom',
  // Testes ficam em test/, espelhando o módulo de src/ que testam.
  roots: ['<rootDir>/test'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/.next/'],
});
