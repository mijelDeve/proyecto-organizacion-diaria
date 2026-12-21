import type { Clock } from '@/shared/domain/clock';
import { editCategory, type CategoryFields } from '../domain/category';
import { CategoryNameTakenError, CategoryNotFoundError } from '../domain/category-errors';
import type { CategoryRepository } from '../domain/category-repository';
import { toCategoryView, type CategoryView } from './category-view';

export type UpdateCategoryDeps = { categories: CategoryRepository; clock: Clock };

export async function updateCategory(
  { categories, clock }: UpdateCategoryDeps,
  id: string,
  fields: CategoryFields,
): Promise<CategoryView> {
  const current = await categories.findById(id);
  if (!current) throw new CategoryNotFoundError();
  const category = editCategory(current, fields, clock.now());
  if ((await categories.save(category)) === 'name_taken') {
    throw new CategoryNameTakenError(category.name);
  }
  return toCategoryView(category);
}
