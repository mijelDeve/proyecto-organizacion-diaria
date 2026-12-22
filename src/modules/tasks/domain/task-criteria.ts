import type { CalendarDate } from '@/shared/domain/calendar-date';
import { isOverdue, type Task } from './task';
import type { TaskPriority } from './task-priority';

/** Qué tareas muestra cada opción del filtro de fecha. */
export type DateCriteria =
  /** Vencidas, las de hoy y las completadas desde `completedSince` (inicio de hoy). */
  | { kind: 'today'; today: CalendarDate; completedSince: Date }
  /** Vencidas y las que vencen entre hoy y `until`, ambos incluidos. */
  | { kind: 'upcoming'; today: CalendarDate; until: CalendarDate }
  | { kind: 'on'; date: CalendarDate }
  | { kind: 'none' }
  | { kind: 'all' };

export type TaskCriteria = {
  date: DateCriteria;
  /** Si está, las tareas hechas solo aparecen si se completaron desde este instante. */
  completedSince?: Date;
  categoryId?: string;
  priority?: TaskPriority;
  source?: string;
  /** Grupo dentro del origen (por ejemplo, un proyecto). Solo junto con `source`. */
  sourceGroup?: string;
  /** Texto a buscar en el título, sin distinguir mayúsculas. */
  search?: string;
};

function matchesDate(task: Task, date: DateCriteria): boolean {
  switch (date.kind) {
    case 'today':
      return (
        isOverdue(task, date.today) ||
        task.dueDate === date.today ||
        (task.completedAt !== null && task.completedAt >= date.completedSince)
      );
    case 'upcoming':
      return (
        isOverdue(task, date.today) ||
        (task.dueDate !== null && task.dueDate >= date.today && task.dueDate <= date.until)
      );
    case 'on':
      return task.dueDate === date.date;
    case 'none':
      return task.dueDate === null;
    case 'all':
      return true;
  }
}

/** Referencia de lo que debe devolver un repositorio con estos criterios. */
export function matchesCriteria(task: Task, criteria: TaskCriteria): boolean {
  if (!matchesDate(task, criteria.date)) return false;
  if (
    criteria.completedSince &&
    task.status === 'done' &&
    !(task.completedAt !== null && task.completedAt >= criteria.completedSince)
  ) {
    return false;
  }
  if (criteria.categoryId !== undefined && task.categoryId !== criteria.categoryId) return false;
  if (criteria.priority !== undefined && task.priority !== criteria.priority) return false;
  if (criteria.source !== undefined && task.source !== criteria.source) return false;
  if (criteria.sourceGroup !== undefined && task.sourceGroup !== criteria.sourceGroup) return false;
  if (criteria.search && !task.title.toLowerCase().includes(criteria.search.toLowerCase())) {
    return false;
  }
  return true;
}
