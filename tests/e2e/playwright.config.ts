import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgres://feirinha:feirinha@localhost:5432/orders';
const MONGODB_URL =
  process.env.MONGODB_URL ?? 'mongodb://feirinha:feirinha@localhost:27017/?authSource=admin';
const OPENSEARCH_URL = process.env.OPENSEARCH_URL ?? 'http://localhost:9200';
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

// Portas configuráveis para rodar o E2E com o `pnpm dev` aberto nas portas padrão.
const port = (name: string, fallback: number) => Number(process.env[name] ?? fallback);
const WEB_PORT = port('E2E_WEB_PORT', 3000);
const ORDERS_PORT = port('E2E_ORDERS_PORT', 3001);
const CATALOG_PORT = port('E2E_CATALOG_PORT', 3002);
const ORDERS_URL = `http://localhost:${ORDERS_PORT}`;
const CATALOG_URL = `http://localhost:${CATALOG_PORT}`;

/**
 * Sobe catalog, orders e web (build de produção) e roda o fluxo de compra no Chromium.
 * Pré-requisitos: Postgres, MongoDB, OpenSearch e Redis de pé, migrados e com seed
 * (`pnpm infra:up && pnpm db:migrate && pnpm db:seed`).
 * O turbo builda o web antes, porque este pacote depende dele.
 */
export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @feirinha/catalog start',
      url: `${CATALOG_URL}/readyz`,
      reuseExistingServer: !isCI,
      env: {
        MONGODB_URL,
        OPENSEARCH_URL,
        REDIS_URL,
        PORT: String(CATALOG_PORT),
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: 'pnpm --filter @feirinha/orders start',
      url: `${ORDERS_URL}/readyz`,
      reuseExistingServer: !isCI,
      env: { DATABASE_URL, CATALOG_URL, REDIS_URL, PORT: String(ORDERS_PORT), LOG_LEVEL: 'warn' },
    },
    {
      command: `pnpm --filter @feirinha/web exec next start --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !isCI,
      env: { ORDERS_URL, CATALOG_URL },
    },
  ],
});
