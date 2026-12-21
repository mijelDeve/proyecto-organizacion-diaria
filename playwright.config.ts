import { defineConfig, devices } from '@playwright/test';

const PORT = 3301;
export const E2E_API_KEY = 'e'.repeat(64);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
  },
  projects: [
    // Tamaño, densidad y user agent de un iPhone 14 sobre Chromium
    { name: 'movil', use: { ...devices['iPhone 14'], browserName: 'chromium' } },
    {
      name: 'escritorio',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'pnpm exec tsx --conditions=react-server scripts/e2e-server.ts',
    url: `http://127.0.0.1:${PORT}/categorias`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      DATABASE_URL:
        process.env.E2E_DATABASE_URL ?? 'postgresql://tareas:tareas@localhost:5482/tareas_e2e',
      APP_TIMEZONE: 'America/Lima',
      API_KEYS: `proyectos:${E2E_API_KEY}`,
      TZ: 'America/Lima',
    },
  },
});
