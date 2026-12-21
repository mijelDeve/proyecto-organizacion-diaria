import type { CategoryRepository } from '../domain/category-repository';
import { toCategoryView, type CategoryView } from './category-view';

export async function listCategories({
  categories,
}: {
  categories: CategoryRepository;
}): Promise<CategoryView[]> {
  return (await categories.list()).map(toCategoryView);
}
