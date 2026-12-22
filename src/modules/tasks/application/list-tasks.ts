import { addDays, startOfDayIn, type CalendarDate } from '@/shared/domain/calendar-date';
import { today as todayOf, type Clock } from '@/shared/domain/clock';
import type { DateCriteria, TaskCriteria } from '../domain/task-criteria';
import { PRIORITY_RANK, type TaskPriority } from '../domain/task-priority';
import type { ExternalSource, TaskRepository } from '../domain/task-repository';
import { TASK_STATUSES, type TaskStatus } from '../domain/task-status';
import { toTaskView, type TaskView } from './task-view';

/** Días que se muestran en «Próximos 7 días», contando hoy. */
const UPCOMING_DAYS = 7;
/** En «Todas» y «Sin fecha», las completadas se limitan a los últimos 7 días salvo que se pidan todas. */
const RECENT_COMPLETED_MS = 7 * 24 * 60 * 60 * 1000;

export type DateFilter =
  | { kind: 'today' | 'tomorrow' | 'upcoming' | 'none' | 'all' }
  | { kind: 'date'; date: CalendarDate };

export type ListTasksInput = {
  date: DateFilter;
  categoryId?: string;
  priority?: TaskPriority;
  source?: string;
  sourceGroup?: string;
  search?: string;
  /** Muestra todas las completadas en «Todas» y «Sin fecha». */
  allCompleted?: boolean;
};

export type TaskGroup = {
  key: string;
  kind: 'overdue' | 'today' | 'tomorrow' | 'date' | 'none' | 'done';
  /** Para `kind: 'date'`. */
  date?: CalendarDate;
  tasks: TaskView[];
};

export type TaskBoard = {
  today: CalendarDate;
  /** Para el listado: Vencidas, Hoy, Mañana, fechas siguientes, Sin fecha y Completadas. */
  groups: TaskGroup[];
  /** Para el kanban: cada columna ordenada por posición. */
  columns: Record<TaskStatus, TaskView[]>;
  /** Las completadas se limitan a los últimos 7 días (se ofrece «Ver todas las completadas»). */
  completedLimited: boolean;
  /** Orígenes distintos de `manual` con alguna tarea y sus grupos (para el filtro de origen). */
  sources: ExternalSource[];
};

export type ListTasksDeps = { tasks: TaskRepository; clock: Clock };

function dateCriteria(filter: DateFilter, today: CalendarDate, clock: Clock): DateCriteria {
  switch (filter.kind) {
    case 'today':
      return { kind: 'today', today, completedSince: startOfDayIn(today, clock.timeZone) };
    case 'tomorrow':
      return { kind: 'on', date: addDays(today, 1) };
    case 'upcoming':
      return { kind: 'upcoming', today, until: addDays(today, UPCOMING_DAYS - 1) };
    case 'date':
      return { kind: 'on', date: filter.date };
    case 'none':
    case 'all':
      return { kind: filter.kind };
  }
}

const byPriorityThenPosition = (a: TaskView, b: TaskView) =>
  PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
  a.position - b.position ||
  a.id.localeCompare(b.id);

const byPosition = (a: TaskView, b: TaskView) =>
  a.position - b.position || a.id.localeCompare(b.id);

/** Agrupa por fecha para el listado. Las completadas van siempre a su propio grupo, al final. */
export function groupForList(tasks: TaskView[], today: CalendarDate): TaskGroup[] {
  const tomorrow = addDays(today, 1);
  const overdue: TaskView[] = [];
  const dueToday: TaskView[] = [];
  const dueTomorrow: TaskView[] = [];
  const later = new Map<CalendarDate, TaskView[]>();
  const undated: TaskView[] = [];
  const done: TaskView[] = [];

  for (const task of tasks) {
    if (task.status === 'done') done.push(task);
    else if (task.dueDate === null) undated.push(task);
    else if (task.dueDate < today) overdue.push(task);
    else if (task.dueDate === today) dueToday.push(task);
    else if (task.dueDate === tomorrow) dueTomorrow.push(task);
    else later.set(task.dueDate, [...(later.get(task.dueDate) ?? []), task]);
  }

  const groups: TaskGroup[] = [
    { key: 'overdue', kind: 'overdue', tasks: overdue },
    { key: 'today', kind: 'today', tasks: dueToday },
    { key: 'tomorrow', kind: 'tomorrow', tasks: dueTomorrow },
    ...[...later.keys()]
      .sort()
      .map((date): TaskGroup => ({ key: date, kind: 'date', date, tasks: later.get(date)! })),
    { key: 'none', kind: 'none', tasks: undated },
  ];
  for (const group of groups) group.tasks.sort(byPriorityThenPosition);

  // Las completadas, de la más reciente a la más antigua
  done.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  groups.push({ key: 'done', kind: 'done', tasks: done });

  return groups.filter((group) => group.tasks.length > 0);
}

export async function listTasks(
  { tasks, clock }: ListTasksDeps,
  input: ListTasksInput,
): Promise<TaskBoard> {
  const today = todayOf(clock);
  const limitsCompleted =
    (input.date.kind === 'all' || input.date.kind === 'none') && !input.allCompleted;

  const criteria: TaskCriteria = {
    date: dateCriteria(input.date, today, clock),
    completedSince: limitsCompleted
      ? new Date(clock.now().getTime() - RECENT_COMPLETED_MS)
      : undefined,
    categoryId: input.categoryId,
    priority: input.priority,
    source: input.source,
    sourceGroup: input.source ? input.sourceGroup : undefined,
    search: input.search?.trim() || undefined,
  };

  const [found, sources] = await Promise.all([tasks.list(criteria), tasks.listExternalSources()]);

  const views = found.map((task) => toTaskView(task, today));
  const columns = Object.fromEntries(
    TASK_STATUSES.map((status) => [
      status,
      views.filter((task) => task.status === status).sort(byPosition),
    ]),
  ) as Record<TaskStatus, TaskView[]>;

  return {
    today,
    groups: groupForList(views, today),
    columns,
    completedLimited: limitsCompleted,
    sources,
  };
}
