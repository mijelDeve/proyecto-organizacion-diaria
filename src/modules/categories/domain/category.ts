import { CategoryValidationError } from './category-errors';
import { isCategoryColor, type CategoryColor } from './category-color';

export const CATEGORY_NAME_MAX = 40;

export type Category = Readonly<{
  id: string;
  name: string;
  color: CategoryColor;
  createdAt: Date;
  updatedAt: Date;
}>;

export type CategoryFields = { name: string; color: string };

function name(value: string): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) throw new CategoryValidationError('Escribe un nombre.', 'name');
  if (normalized.length > CATEGORY_NAME_MAX) {
    throw new CategoryValidationError(
      `El nombre admite hasta ${CATEGORY_NAME_MAX} caracteres.`,
      'name',
    );
  }
  return normalized;
}

function color(value: string): CategoryColor {
  if (!isCategoryColor(value)) throw new CategoryValidationError('Elige un color.', 'color');
  return value;
}

export function newCategory(id: string, fields: CategoryFields, now: Date): Category {
  return {
    id,
    name: name(fields.name),
    color: color(fields.color),
    createdAt: now,
    updatedAt: now,
  };
}

export function editCategory(category: Category, fields: CategoryFields, now: Date): Category {
  return { ...category, name: name(fields.name), color: color(fields.color), updatedAt: now };
}
