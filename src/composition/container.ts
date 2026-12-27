import 'server-only';
import { createCategory } from '@/modules/categories/application/create-category';
import type { CategoryFields } from '@/modules/categories/domain/category';
import { deleteCategory } from '@/modules/categories/application/delete-category';
import { listCategories } from '@/modules/categories/application/list-categories';
import { updateCategory } from '@/modules/categories/application/update-category';
import { DrizzleCategoryRepository } from '@/modules/categories/infrastructure/persistence/drizzle-category-repository';
import { createHabit } from '@/modules/habits/application/create-habit';
import { deleteHabit } from '@/modules/habits/application/delete-habit';
import {
  getHabitsWeek,
  type GetHabitsWeekInput,
} from '@/modules/habits/application/get-habits-week';
import { getHabitsProgress } from '@/modules/habits/application/get-habits-progress';
import { pauseHabit } from '@/modules/habits/application/pause-habit';
import { reorderHabit, type ReorderDirection } from '@/modules/habits/application/reorder-habit';
import {
  setHabitCheck,
  type SetHabitCheckInput,
} from '@/modules/habits/application/set-habit-check';
import { updateHabit } from '@/modules/habits/application/update-habit';
import type { HabitFields } from '@/modules/habits/domain/habit';
import type { ProgressRange } from '@/modules/habits/domain/habit-stats';
import { DrizzleHabitRepository } from '@/modules/habits/infrastructure/persistence/drizzle-habit-repository';
import { countTasksByCategory } from '@/modules/tasks/application/count-tasks-by-category';
import { createTask, type CreateTaskInput } from '@/modules/tasks/application/create-task';
import { deleteTask } from '@/modules/tasks/application/delete-task';
import { findTask, getTask } from '@/modules/tasks/application/get-task';
import {
  listSourceTasks,
  type ListSourceTasksInput,
} from '@/modules/tasks/application/list-source-tasks';
import {
  listCalendarEvents,
  type ListCalendarEventsInput,
} from '@/modules/tasks/application/list-calendar-events';
import { listTasks, type ListTasksInput } from '@/modules/tasks/application/list-tasks';
import { moveTask, type MoveTaskInput } from '@/modules/tasks/application/move-task';
import {
  planCalendarTask,
  type PlanCalendarTaskInput,
} from '@/modules/tasks/application/plan-calendar-task';
import type { TaskScope } from '@/modules/tasks/application/task-access';
import { updateTask, type UpdateTaskInput } from '@/modules/tasks/application/update-task';
import { DrizzleTaskRepository } from '@/modules/tasks/infrastructure/persistence/drizzle-task-repository';
import { database } from '@/shared/infrastructure/database';
import { systemClock } from '@/shared/infrastructure/system-clock';
import { uuidGenerator } from '@/shared/infrastructure/uuid-generator';

/**
 * Une los puertos con sus adaptadores. Las dependencias se crean en cada llamada (son ligeras y
 * comparten el pool), así nada se conecta a la base de datos al importar: `pnpm build` no la necesita.
 */
function deps() {
  const db = database();
  return {
    tasks: new DrizzleTaskRepository(db),
    categories: new DrizzleCategoryRepository(db),
    habits: new DrizzleHabitRepository(db),
    clock: systemClock,
    ids: uuidGenerator,
  };
}

export const tasks = {
  list: (input: ListTasksInput) => listTasks(deps(), input),
  create: (input: CreateTaskInput, source?: string) => createTask(deps(), input, source),
  update: (input: UpdateTaskInput, scope?: TaskScope) => updateTask(deps(), input, scope),
  move: (input: MoveTaskInput) => moveTask(deps(), input),
  delete: (id: string, scope?: TaskScope) => deleteTask(deps(), id, scope),
  countByCategory: () => countTasksByCategory(deps()),
  find: (id: string) => findTask(deps(), id),
  get: (id: string, scope?: TaskScope) => getTask(deps(), id, scope),
  listForSource: (input: ListSourceTasksInput) => listSourceTasks(deps(), input),
  listForCalendar: (input: ListCalendarEventsInput) => listCalendarEvents(deps(), input),
  planFromCalendar: (input: PlanCalendarTaskInput) => planCalendarTask(deps(), input),
};

export const categories = {
  list: () => listCategories(deps()),
  create: (fields: CategoryFields) => createCategory(deps(), fields),
  update: (id: string, fields: CategoryFields) => updateCategory(deps(), id, fields),
  delete: (id: string) => deleteCategory(deps(), id),
};

export const habits = {
  week: (input: GetHabitsWeekInput) => getHabitsWeek(deps(), input),
  progress: (range: ProgressRange) => getHabitsProgress(deps(), range),
  create: (fields: HabitFields) => createHabit(deps(), fields),
  update: (id: string, fields: HabitFields) => updateHabit(deps(), id, fields),
  pause: (id: string, paused: boolean) => pauseHabit(deps(), id, paused),
  delete: (id: string) => deleteHabit(deps(), id),
  reorder: (id: string, direction: ReorderDirection) => reorderHabit(deps(), id, direction),
  setCheck: (input: SetHabitCheckInput) => setHabitCheck(deps(), input),
};
