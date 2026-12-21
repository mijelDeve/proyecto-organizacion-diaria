import type { CategoryColor } from '../domain/category-color';

export const COLOR_LABELS: Record<CategoryColor, string> = {
  gray: 'Gris',
  red: 'Rojo',
  orange: 'Naranja',
  yellow: 'Amarillo',
  green: 'Verde',
  teal: 'Turquesa',
  blue: 'Azul',
  violet: 'Violeta',
};

export function taskCountLabel(count: number): string {
  if (count === 0) return 'Sin tareas';
  return count === 1 ? '1 tarea' : `${count} tareas`;
}
