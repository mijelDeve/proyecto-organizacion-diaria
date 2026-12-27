import { today, type Clock } from '@/shared/domain/clock';
import type { IdGenerator } from '@/shared/domain/id-generator';
import { newTask, type Subtask, type TaskKind } from '../domain/task';
import type { TaskRepository } from '../domain/task-repository';
import { MANUAL_SOURCE } from '../domain/task-source';
import { topPosition } from '../domain/task-position';
import type { TaskPriority } from '../domain/task-priority';
import type { TaskStatus } from '../domain/task-status';
import { toTaskView, type TaskView } from './task-view';

export type CreateTaskInput = {
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  categoryId?: string | null;
  status?: TaskStatus;
  externalId?: string | null;
  externalUrl?: string | null;
  sourceGroup?: string | null;
  sourceGroupId?: string | null;
  sourceGroupColor?: string | null;
  kind?: TaskKind;
  subtasks?: readonly Subtask[];
};

export type CreateTaskDeps = { tasks: TaskRepository; clock: Clock; ids: IdGenerator };

export type CreateTaskResult = { task: TaskView; created: boolean };

/**
 * Crea una tarea al inicio de su columna. Para los servicios es idempotente:
 * si ya existe una con el mismo `externalId`, la devuelve sin cambiarla (`created: false`).
 */
export async function createTask(
  { tasks, clock, ids }: CreateTaskDeps,
  input: CreateTaskInput,
  source: string = MANUAL_SOURCE,
): Promise<CreateTaskResult> {
  const findExisting = async () => {
    const externalId = input.externalId?.trim();
    if (source === MANUAL_SOURCE || !externalId) return null;
    return tasks.findByExternalId(source, externalId);
  };

  const existing = await findExisting();
  if (existing) return { task: toTaskView(existing, today(clock)), created: false };

  const status = input.status ?? 'todo';
  const now = clock.now();
  const task = newTask({
    ...input,
    id: ids.next(),
    status,
    source,
    position: topPosition(await tasks.firstPosition(status)),
    now,
  });

  if ((await tasks.insert(task)) === 'duplicate') {
    // Otra petición simultánea la creó antes: la restricción única decide.
    const winner = await findExisting();
    if (winner) return { task: toTaskView(winner, today(clock)), created: false };
  }
  return { task: toTaskView(task, today(clock)), created: true };
}
