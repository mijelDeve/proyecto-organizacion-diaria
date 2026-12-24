import { calendarDateIn } from '@/shared/domain/calendar-date';
import type { Clock } from '@/shared/domain/clock';
import type { IdGenerator } from '@/shared/domain/id-generator';
import type { Habit, Weekday } from '../domain/habit';
import type { HabitRepository } from '../domain/habit-repository';
import type { HabitCalendar } from '../domain/habit-schedule';

export type HabitDeps = { habits: HabitRepository; clock: Clock; ids: IdGenerator };

/** Datos planos de un hábito para la interfaz. */
export type HabitView = { id: string; name: string; weekdays: Weekday[]; paused: boolean };

export function toHabitView(habit: Habit): HabitView {
  return {
    id: habit.id,
    name: habit.name,
    weekdays: [...habit.weekdays],
    paused: habit.pausedAt !== null,
  };
}

/** El calendario del hábito: sus días y el día en que se creó, en la zona de la aplicación. */
export function calendarOf(habit: Habit, clock: Clock): HabitCalendar {
  return { weekdays: habit.weekdays, startDate: calendarDateIn(habit.createdAt, clock.timeZone) };
}
