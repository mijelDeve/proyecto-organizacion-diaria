import type { Task } from '../domain/task';
import { TaskNotFoundError } from '../domain/task-errors';
import type { TaskRepository } from '../domain/task-repository';

/** Restringe el acceso: un servicio solo ve sus propias tareas. Sin `source`, se accede a todas. */
export type TaskScope = { source?: string };

/** Busca la tarea; si no existe o pertenece a otro origen, responde como si no existiera. */
export async function findAccessibleTask(
  tasks: TaskRepository,
  id: string,
  scope: TaskScope = {},
): Promise<Task> {
  const task = await tasks.findById(id);
  if (!task || (scope.source !== undefined && task.source !== scope.source)) {
    throw new TaskNotFoundError();
  }
  return task;
}
