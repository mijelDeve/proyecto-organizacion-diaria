import type { TaskRepository } from '../domain/task-repository';
import { TaskNotFoundError } from '../domain/task-errors';
import { findAccessibleTask, type TaskScope } from './task-access';

export async function deleteTask(
  { tasks }: { tasks: TaskRepository },
  id: string,
  scope: TaskScope = {},
): Promise<void> {
  await findAccessibleTask(tasks, id, scope);
  if (!(await tasks.delete(id))) throw new TaskNotFoundError();
}
