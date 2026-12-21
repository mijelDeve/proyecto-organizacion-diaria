import { CategoryNotFoundError } from '../domain/category-errors';
import type { CategoryRepository } from '../domain/category-repository';

/** Elimina la categoría; sus tareas se conservan sin categoría. */
export async function deleteCategory(
  { categories }: { categories: CategoryRepository },
  id: string,
): Promise<void> {
  if (!(await categories.delete(id))) throw new CategoryNotFoundError();
}
