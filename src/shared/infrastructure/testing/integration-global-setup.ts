import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { TEST_DATABASE_URL } from '../../../../vitest.integration.config';

/** Deja la base de pruebas vacía y con todas las migraciones. Nunca toca la de desarrollo. */
export default async function setup() {
  if (!/_test(\?|$)/.test(new URL(TEST_DATABASE_URL).pathname)) {
    throw new Error(
      'Las pruebas de integración solo usan una base de datos cuyo nombre termina en _test.',
    );
  }
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
  try {
    await pool.query(
      'drop schema if exists drizzle cascade; drop schema public cascade; create schema public;',
    );
    await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
  } finally {
    await pool.end();
  }
}
