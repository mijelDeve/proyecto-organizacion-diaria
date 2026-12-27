import type { Clock } from '@/shared/domain/clock';
import type { CalendarTaskQuery, TaskRepository } from '../domain/task-repository';
import { toCalendarEvent, type CalendarEvent } from './calendar-event';

export const CALENDAR_PAGE_SIZE = 200;

export type ListCalendarEventsInput = Pick<CalendarTaskQuery, 'days' | 'afterId'>;

export type CalendarEventPage = { events: CalendarEvent[]; nextId: string | null };

/** Tareas de todos los orígenes para el calendario. Los hitos llegan desde su propio servicio. */
export async function listCalendarEvents(
  { tasks, clock }: { tasks: TaskRepository; clock: Clock },
  input: ListCalendarEventsInput,
): Promise<CalendarEventPage> {
  const found = await tasks.listForCalendar({ ...input, limit: CALENDAR_PAGE_SIZE + 1 });
  const page = found.slice(0, CALENDAR_PAGE_SIZE);
  return {
    events: page.map((task) => toCalendarEvent(task, clock.timeZone)),
    nextId: found.length > page.length ? page.at(-1)!.id : null,
  };
}
