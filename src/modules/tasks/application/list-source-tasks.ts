import { today, type Clock } from '@/shared/domain/clock';
import type { TaskRepository } from '../domain/task-repository';
import type { TaskStatus } from '../domain/task-status';
import { toTaskView, type TaskView } from './task-view';

export const MAX_PAGE_SIZE = 100;

export type ListSourceTasksInput = {
  /** Servicio que consulta: solo ve sus propias tareas. */
  source: string;
  externalId?: string;
  status?: TaskStatus;
  updatedSince?: Date;
  after?: { updatedAt: Date; id: string };
  limit?: number;
};

export type SourceTaskPage = {
  items: TaskView[];
  /** Clave de la última tarea si hay más páginas; `null` si es la última. */
  next: { updatedAt: string; id: string } | null;
};

/** Tareas de un servicio, ordenadas por `updatedAt` e `id`, con paginación por cursor. */
export async function listSourceTasks(
  { tasks, clock }: { tasks: TaskRepository; clock: Clock },
  input: ListSourceTasksInput,
): Promise<SourceTaskPage> {
  const limit = Math.min(Math.max(1, Math.trunc(input.limit ?? MAX_PAGE_SIZE)), MAX_PAGE_SIZE);
  const found = await tasks.listBySource({ ...input, limit: limit + 1 });
  const page = found.slice(0, limit);
  const last = page.at(-1);
  const day = today(clock);
  return {
    items: page.map((task) => toTaskView(task, day)),
    next:
      found.length > limit && last
        ? { updatedAt: last.updatedAt.toISOString(), id: last.id }
        : null,
  };
}
