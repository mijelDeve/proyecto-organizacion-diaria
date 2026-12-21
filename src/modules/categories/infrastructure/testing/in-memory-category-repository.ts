import type { Category } from '../../domain/category';
import type { CategoryRepository } from '../../domain/category-repository';

/** Repositorio en memoria para las pruebas unitarias. */
export class InMemoryCategoryRepository implements CategoryRepository {
  private rows = new Map<string, Category>();

  private nameTaken(category: Category) {
    const name = category.name.toLowerCase();
    return [...this.rows.values()].some(
      (c) => c.id !== category.id && c.name.toLowerCase() === name,
    );
  }

  async list() {
    return [...this.rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }

  async insert(category: Category) {
    if (this.nameTaken(category)) return 'name_taken' as const;
    this.rows.set(category.id, category);
    return 'inserted' as const;
  }

  async save(category: Category) {
    if (this.nameTaken(category)) return 'name_taken' as const;
    this.rows.set(category.id, category);
    return 'saved' as const;
  }

  async delete(id: string) {
    return this.rows.delete(id);
  }
}
