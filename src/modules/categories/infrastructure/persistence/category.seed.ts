import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '@/shared/infrastructure/database';
import type { CategoryColor } from '../../domain/category-color';

const DEFAULT_CATEGORIES: { name: string; color: CategoryColor }[] = [
  { name: 'Trabajo', color: 'blue' },
  { name: 'Personal', color: 'violet' },
  { name: 'Casa', color: 'green' },
  { name: 'Salud', color: 'red' },
];

/** Semilla idempotente: crea las categorías iniciales que falten, sin tocar las existentes. */
export async function seedCategories(db: DatabaseExecutor): Promise<number> {
  let created = 0;
  for (const { name, color } of DEFAULT_CATEGORIES) {
    const result = await db.execute(sql`
      insert into categories (id, name, color, created_at, updated_at)
      values (${randomUUID()}, ${name}, ${color}, now(), now())
      on conflict (lower(name)) do nothing`);
    created += result.rowCount ?? 0;
  }
  return created;
}
