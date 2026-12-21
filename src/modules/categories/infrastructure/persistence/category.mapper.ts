import type { Category } from '../../domain/category';
import { isCategoryColor } from '../../domain/category-color';
import type { CategoryRow } from './category.schema';

export function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    color: isCategoryColor(row.color) ? row.color : 'gray',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toCategoryRow(category: Category): CategoryRow {
  return { ...category };
}
