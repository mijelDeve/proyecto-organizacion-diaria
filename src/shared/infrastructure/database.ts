import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from './env';

export type Database = NodePgDatabase;

type DatabaseHolder = { pool: Pool; db: Database };

// En desarrollo, el hot reload vuelve a evaluar los módulos: el pool se guarda en globalThis para reutilizarlo.
const globalForDb = globalThis as typeof globalThis & { __misTareasDb?: DatabaseHolder };

function connect(): DatabaseHolder {
  const pool = new Pool({ connectionString: env().DATABASE_URL, max: 10 });
  pool.on('error', (error) => console.error('[db] error en una conexión inactiva', error));
  return { pool, db: drizzle(pool) };
}

export function database(): Database {
  globalForDb.__misTareasDb ??= connect();
  return globalForDb.__misTareasDb.db;
}

export async function closeDatabase(): Promise<void> {
  const holder = globalForDb.__misTareasDb;
  globalForDb.__misTareasDb = undefined;
  await holder?.pool.end();
}
