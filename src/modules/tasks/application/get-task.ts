import { today, type Clock } from '@/shared/domain/clock';
import { isUuid } from '@/shared/domain/id-generator';
import type { TaskRepository } from '../domain/task-repository';
import { findAccessibleTask, type TaskScope } from './task-access';
import { toTaskView, type TaskView } from './task-view';

export async function getTask(
  { tasks, clock }: { tasks: TaskRepository; clock: Clock },
  id: string,
  scope: TaskScope = {},
): Promise<TaskView> {
  return toTaskView(await findAccessibleTask(tasks, id, scope), today(clock));
}

/** Como `getTask`, pero `null` si no existe: para un enlace que puede haber quedado viejo. */
export async function findTask(
  { tasks, clock }: { tasks: TaskRepository; clock: Clock },
  id: string,
): Promise<TaskView | null> {
  const task = isUuid(id) ? await tasks.findById(id) : null;
  return task ? toTaskView(task, today(clock)) : null;
}
