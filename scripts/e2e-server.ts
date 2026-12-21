/**
 * Servidor para los e2e: recrea una base de datos vacía (nunca la de desarrollo), aplica las
 * migraciones y la semilla, y arranca el build de producción. Requiere `next build` antes.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import { seedCategories } from '@/modules/categories/infrastructure/persistence/category.seed';

const databaseUrl = process.env.DATABASE_URL!;
const port = process.env.PORT ?? '3301';

async function recreateDatabase() {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  if (!name.endsWith('_e2e')) throw new Error('La base de datos de e2e debe terminar en _e2e.');
  url.pathname = '/postgres';
  const admin = new Client({ connectionString: url.toString() });
  await admin.connect();
  await admin.query(`drop database if exists "${name}" with (force)`);
  await admin.query(`create database "${name}"`);
  await admin.end();
}

async function main() {
  if (!existsSync(path.join('.next', 'BUILD_ID')))
    throw new Error('Ejecuta `pnpm build` antes de los e2e.');
  await recreateDatabase();
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
  await seedCategories(drizzle(pool));
  await pool.end();

  const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next');
  const server = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', port], {
    stdio: 'inherit',
    env: process.env,
  });
  const stop = () => server.kill();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  server.on('exit', (code) => process.exit(code ?? 0));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
