import { today, type Clock } from '@/shared/domain/clock';
import { placeTask, type Task } from '../domain/task';
import type { TaskRepository } from '../domain/task-repository';
import { POSITION_STEP, positionBetween, topPosition } from '../domain/task-position';
import type { TaskStatus } from '../domain/task-status';
import { findAccessibleTask } from './task-access';
import { toTaskView, type TaskView } from './task-view';

export type MoveTaskInput = {
  taskId: string;
  status: TaskStatus;
  /** Vecinas visibles en la columna de destino; `null` si no hay. */
  previousTaskId: string | null;
  nextTaskId: string | null;
};

export type MoveTaskDeps = { tasks: TaskRepository; clock: Clock };

/** Mueve una tarea a una columna y la coloca entre sus vecinas visibles. */
export async function moveTask(
  { tasks, clock }: MoveTaskDeps,
  input: MoveTaskInput,
): Promise<TaskView> {
  return tasks.transaction(async (repository) => {
    const task = await findAccessibleTask(repository, input.taskId);

    // Una vecina que ya no existe o que está en otra columna se ignora.
    const neighbor = async (id: string | null): Promise<Task | null> => {
      if (!id || id === task.id) return null;
      const found = await repository.findById(id);
      return found?.status === input.status ? found : null;
    };
    const resolve = async () => {
      const [previous, next] = await Promise.all([
        neighbor(input.previousTaskId),
        neighbor(input.nextTaskId),
      ]);
      return { previous, next };
    };

    let { previous, next } = await resolve();
    let position: number | null;
    if (!previous && !next) {
      position = topPosition(await repository.firstPosition(input.status, task.id));
    } else {
      position = positionBetween(previous?.position ?? null, next?.position ?? null);
      if (position === null) {
        // Sin espacio entre las vecinas: se renumera la columna y se vuelve a calcular.
        await repository.renumberColumn(input.status);
        ({ previous, next } = await resolve());
        position =
          positionBetween(previous?.position ?? null, next?.position ?? null) ??
          (previous ? previous.position + POSITION_STEP / 2 : 0);
      }
    }

    const moved = placeTask(task, input.status, position, clock.now());
    await repository.save(moved);
    return toTaskView(moved, today(clock));
  });
}
