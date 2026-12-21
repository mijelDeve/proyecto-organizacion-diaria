import type { Category } from '../domain/category';
import type { CategoryColor } from '../domain/category-color';

export type CategoryView = { id: string; name: string; color: CategoryColor };

export function toCategoryView(category: Category): CategoryView {
  return { id: category.id, name: category.name, color: category.color };
}
