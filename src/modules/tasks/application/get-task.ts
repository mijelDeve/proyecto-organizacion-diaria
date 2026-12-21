import { today, type Clock } from '@/shared/domain/clock';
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
