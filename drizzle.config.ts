import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  out: './drizzle',
  schema: './src/modules/*/infrastructure/persistence/*.schema.ts',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://tareas:tareas@localhost:5482/tareas',
  },
  strict: true,
});
