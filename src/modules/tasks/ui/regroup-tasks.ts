import type { TaskGroup } from '../application/list-tasks';
import type { TaskView } from '../application/task-view';
import { PRIORITY_RANK, TASK_PRIORITIES, type TaskPriority } from '../domain/task-priority';
import type { TaskGrouping } from './task-filters';
import type { CategoryOption } from './types';

/** Grupo del listado: por fecha (los que envía el servidor), por prioridad o por categoría. */
export type ListGroup =
  | TaskGroup
  | { key: string; kind: 'priority'; priority: TaskPriority; tasks: TaskView[] }
  /** Sin `category`: las tareas sin categoría. */
  | { key: string; kind: 'category'; category?: CategoryOption; tasks: TaskView[] };

const byPriority = (a: TaskView, b: TaskView) =>
  PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];

/** De la fecha más antigua a la más lejana; sin fecha, al final. */
const byDate = (a: TaskView, b: TaskView) =>
  a.dueDate === b.dueDate
    ? a.position - b.position || a.id.localeCompare(b.id)
    : a.dueDate === null
      ? 1
      : b.dueDate === null
        ? -1
        : a.dueDate.localeCompare(b.dueDate);

/** Reagrupa el listado. Las completadas conservan su propio grupo al final. */
export function regroupTasks(
  groups: TaskGroup[],
  grouping: TaskGrouping,
  categories: CategoryOption[],
): ListGroup[] {
  if (grouping === 'date') return groups;

  const done = groups.filter((group) => group.kind === 'done');
  const pending = groups.filter((group) => group.kind !== 'done').flatMap((group) => group.tasks);

  let regrouped: ListGroup[];
  if (grouping === 'priority') {
    pending.sort(byDate);
    regrouped = [...TASK_PRIORITIES].reverse().map((priority) => ({
      key: `priority-${priority}`,
      kind: 'priority',
      priority,
      tasks: pending.filter((task) => task.priority === priority),
    }));
  } else {
    pending.sort((a, b) => byPriority(a, b) || byDate(a, b));
    const known = new Set(categories.map((category) => category.id));
    regrouped = [
      ...categories.map((category): ListGroup => ({
        key: `category-${category.id}`,
        kind: 'category',
        category,
        tasks: pending.filter((task) => task.categoryId === category.id),
      })),
      {
        key: 'category-none',
        kind: 'category',
        tasks: pending.filter((task) => !task.categoryId || !known.has(task.categoryId)),
      },
    ];
  }
  return [...regrouped.filter((group) => group.tasks.length > 0), ...done];
}
