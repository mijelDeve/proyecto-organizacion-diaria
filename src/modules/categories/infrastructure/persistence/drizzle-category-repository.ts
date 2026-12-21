import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { pgErrorCode, type DatabaseExecutor } from '@/shared/infrastructure/database';
import type { Category } from '../../domain/category';
import type { CategoryRepository } from '../../domain/category-repository';
import { toCategory, toCategoryRow } from './category.mapper';
import { categories } from './category.schema';

const UNIQUE_VIOLATION = '23505';

export class DrizzleCategoryRepository implements CategoryRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async list() {
    const rows = await this.db
      .select()
      .from(categories)
      .orderBy(sql`lower(${categories.name})`, categories.id);
    return rows.map(toCategory);
  }

  async findById(id: string) {
    const [row] = await this.db.select().from(categories).where(eq(categories.id, id));
    return row ? toCategory(row) : null;
  }

  async insert(category: Category) {
    try {
      await this.db.insert(categories).values(toCategoryRow(category));
      return 'inserted' as const;
    } catch (error) {
      if (pgErrorCode(error) === UNIQUE_VIOLATION) return 'name_taken' as const;
      throw error;
    }
  }

  async save(category: Category) {
    const { id, ...fields } = toCategoryRow(category);
    try {
      await this.db.update(categories).set(fields).where(eq(categories.id, id));
      return 'saved' as const;
    } catch (error) {
      if (pgErrorCode(error) === UNIQUE_VIOLATION) return 'name_taken' as const;
      throw error;
    }
  }

  async delete(id: string) {
    // ON DELETE SET NULL deja sus tareas sin categoría
    const deleted = await this.db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning({ id: categories.id });
    return deleted.length > 0;
  }
}
