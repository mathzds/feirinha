import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgres://feirinha:feirinha@localhost:5432/orders';

/**
 * Sobe o orders e o web (build de produção) e roda o fluxo de compra no Chromium.
 * Pré-requisitos: Postgres de pé e migrado (`pnpm infra:up && pnpm db:migrate`).
 * O turbo builda o web antes, porque este pacote depende dele.
 */
export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @feirinha/orders start',
      url: 'http://localhost:3001/readyz',
      reuseExistingServer: !isCI,
      env: { DATABASE_URL, PORT: '3001', LOG_LEVEL: 'warn' },
    },
    {
      command: 'pnpm --filter @feirinha/web start',
      url: 'http://localhost:3000',
      reuseExistingServer: !isCI,
      env: { ORDERS_URL: 'http://localhost:3001' },
    },
  ],
});
