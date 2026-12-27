import type { Clock } from '@/shared/domain/clock';
import { placeTask, planTask, type TaskPlan } from '../domain/task';
import { TaskNotFoundError } from '../domain/task-errors';
import { topPosition } from '../domain/task-position';
import type { TaskRepository } from '../domain/task-repository';
import { toCalendarEvent, type CalendarEvent } from './calendar-event';

export type PlanCalendarTaskInput = {
  id: string;
  plan: TaskPlan;
  completed?: boolean;
  /** La última versión que conoce el calendario. */
  knownVersion: Date;
};

/** Con `saved: false` nadie sobrescribió nada: `event` es la versión actual. */
export type PlanCalendarTaskResult = { saved: boolean; event: CalendarEvent };

/** Lo único que el calendario puede cambiar: el día, la hora, la duración y si está hecha. */
export async function planCalendarTask(
  { tasks, clock }: { tasks: TaskRepository; clock: Clock },
  { id, plan, completed, knownVersion }: PlanCalendarTaskInput,
): Promise<PlanCalendarTaskResult> {
  return tasks.transaction(async (repository) => {
    const current = await repository.findById(id);
    if (!current || current.kind !== 'task') throw new TaskNotFoundError();

    const now = clock.now();
    let task = planTask(current, plan, now);
    if (completed !== undefined && completed !== (current.status === 'done')) {
      const status = completed ? 'done' : 'todo';
      task = placeTask(task, status, topPosition(await repository.firstPosition(status, id)), now);
    }
    if (await repository.saveIfUnchanged(task, knownVersion))
      return { saved: true, event: toCalendarEvent(task, clock.timeZone) };

    const latest = await repository.findById(id);
    if (!latest) throw new TaskNotFoundError();
    return { saved: false, event: toCalendarEvent(latest, clock.timeZone) };
  });
}
