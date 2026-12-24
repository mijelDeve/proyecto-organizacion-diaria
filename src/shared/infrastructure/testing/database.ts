import { sql } from 'drizzle-orm';
import { database } from '../database';

/** Vacía las tablas entre pruebas. */
export async function resetDatabase() {
  await database().execute(
    sql`truncate table habit_checks, habits, tasks, categories restart identity cascade`,
  );
}
