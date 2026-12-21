import { today, type Clock } from '@/shared/domain/clock';
import { editTask, placeTask, type TaskChanges } from '../domain/task';
import type { TaskRepository } from '../domain/task-repository';
import { topPosition } from '../domain/task-position';
import type { TaskStatus } from '../domain/task-status';
import { findAccessibleTask, type TaskScope } from './task-access';
import { toTaskView, type TaskView } from './task-view';

export type UpdateTaskInput = { id: string; changes: TaskChanges & { status?: TaskStatus } };

export type UpdateTaskDeps = { tasks: TaskRepository; clock: Clock };

/**
 * Cambia solo los campos enviados. Si cambia el estado, la tarea va al inicio de la columna de destino.
 * Si la interfaz y un servicio cambian el mismo campo, prevalece el último cambio.
 */
export async function updateTask(
  { tasks, clock }: UpdateTaskDeps,
  { id, changes }: UpdateTaskInput,
  scope: TaskScope = {},
): Promise<TaskView> {
  return tasks.transaction(async (repository) => {
    const current = await findAccessibleTask(repository, id, scope);
    const now = clock.now();
    const { status, ...fields } = changes;

    let task = editTask(current, fields, now);
    if (status !== undefined && status !== current.status) {
      task = placeTask(task, status, topPosition(await repository.firstPosition(status, id)), now);
    }

    await repository.save(task);
    return toTaskView(task, today(clock));
  });
}
