import { sql } from 'drizzle-orm';
import { database } from '../database';

/** Vacía las tablas entre pruebas. */
export async function resetDatabase() {
  await database().execute(sql`truncate table tasks, categories restart identity cascade`);
}
