import type { Category } from './category';

/** Puerto de salida del módulo de categorías. */
export interface CategoryRepository {
  /** Ordenadas por nombre. */
  list(): Promise<Category[]>;
  findById(id: string): Promise<Category | null>;
  /** Devuelve `name_taken` si ya existe otra con el mismo nombre, sin distinguir mayúsculas. */
  insert(category: Category): Promise<'inserted' | 'name_taken'>;
  save(category: Category): Promise<'saved' | 'name_taken'>;
  /** Sus tareas se conservan y quedan sin categoría. Devuelve `false` si no existía. */
  delete(id: string): Promise<boolean>;
}
