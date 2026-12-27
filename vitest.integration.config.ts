import { defineConfig } from 'vitest/config';
import path from 'node:path';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://tareas:tareas@localhost:5482/tareas_test';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // `server-only` lanza fuera de Next.js: en las pruebas se sustituye por un módulo vacío
      'server-only': path.resolve(
        import.meta.dirname,
        'src/shared/infrastructure/testing/empty.ts',
      ),
    },
  },
  test: {
    include: ['src/**/*.integration.test.ts'],
    environment: 'node',
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      APP_TIMEZONE: 'America/Lima',
      // Claves de prueba (no son secretas): dos servicios para comprobar el aislamiento, y el calendario
      API_KEYS: `proyectos:${'p'.repeat(64)},compras:${'c'.repeat(64)},calendario:${'k'.repeat(64)}`,
    },
    globalSetup: ['./src/shared/infrastructure/testing/integration-global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
