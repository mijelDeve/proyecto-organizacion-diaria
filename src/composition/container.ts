import 'server-only';
import { createCategory } from '@/modules/categories/application/create-category';
import type { CategoryFields } from '@/modules/categories/domain/category';
import { deleteCategory } from '@/modules/categories/application/delete-category';
import { listCategories } from '@/modules/categories/application/list-categories';
import { updateCategory } from '@/modules/categories/application/update-category';
import { DrizzleCategoryRepository } from '@/modules/categories/infrastructure/persistence/drizzle-category-repository';
import { countTasksByCategory } from '@/modules/tasks/application/count-tasks-by-category';
import { createTask, type CreateTaskInput } from '@/modules/tasks/application/create-task';
import { deleteTask } from '@/modules/tasks/application/delete-task';
import { getTask } from '@/modules/tasks/application/get-task';
import {
  listSourceTasks,
  type ListSourceTasksInput,
} from '@/modules/tasks/application/list-source-tasks';
import { listTasks, type ListTasksInput } from '@/modules/tasks/application/list-tasks';
import { moveTask, type MoveTaskInput } from '@/modules/tasks/application/move-task';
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
  get: (id: string, scope?: TaskScope) => getTask(deps(), id, scope),
  listForSource: (input: ListSourceTasksInput) => listSourceTasks(deps(), input),
};

export const categories = {
  list: () => listCategories(deps()),
  create: (fields: CategoryFields) => createCategory(deps(), fields),
  update: (id: string, fields: CategoryFields) => updateCategory(deps(), id, fields),
  delete: (id: string) => deleteCategory(deps(), id),
};
