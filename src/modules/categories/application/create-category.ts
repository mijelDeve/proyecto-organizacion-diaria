import type { Clock } from '@/shared/domain/clock';
import type { IdGenerator } from '@/shared/domain/id-generator';
import { newCategory, type CategoryFields } from '../domain/category';
import { CategoryNameTakenError } from '../domain/category-errors';
import type { CategoryRepository } from '../domain/category-repository';
import { toCategoryView, type CategoryView } from './category-view';

export type CreateCategoryDeps = { categories: CategoryRepository; clock: Clock; ids: IdGenerator };

export async function createCategory(
  { categories, clock, ids }: CreateCategoryDeps,
  fields: CategoryFields,
): Promise<CategoryView> {
  const category = newCategory(ids.next(), fields, clock.now());
  if ((await categories.insert(category)) === 'name_taken') {
    throw new CategoryNameTakenError(category.name);
  }
  return toCategoryView(category);
}
