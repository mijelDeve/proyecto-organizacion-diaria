import { addDays, weekday, type CalendarDate } from '@/shared/domain/calendar-date';
import type { Weekday } from './habit';
import { HabitDayNotAllowedError } from './habit-errors';

/** Lo que el calendario de un hábito necesita saber de él. */
export type HabitCalendar = {
  weekdays: readonly Weekday[];
  /** Día en que se creó, en la zona horaria de la aplicación: antes de él no toca. */
  startDate: CalendarDate;
};

/** Estado de un hábito en un día concreto. */
export type HabitDayState = 'done' | 'pending' | 'off' | 'future';

/** Las fechas `YYYY-MM-DD` se comparan bien como cadenas. */
const before = (a: CalendarDate, b: CalendarDate) => a < b;

/** Toca ese día: es uno de sus días de la semana y no es anterior a su creación. */
export function isScheduled(habit: HabitCalendar, date: CalendarDate): boolean {
  return !before(date, habit.startDate) && habit.weekdays.includes(weekday(date) as Weekday);
}

export function dayState(
  habit: HabitCalendar,
  date: CalendarDate,
  today: CalendarDate,
  done: boolean,
): HabitDayState {
  if (!isScheduled(habit, date)) return 'off';
  if (before(today, date)) return 'future';
  return done ? 'done' : 'pending';
}

/** Solo se marcan (o desmarcan) días que tocan, de hoy hacia atrás. */
export function assertCanCheck(habit: HabitCalendar, date: CalendarDate, today: CalendarDate) {
  if (before(today, date)) {
    throw new HabitDayNotAllowedError('No se puede marcar un día que todavía no llega.', 'date');
  }
  if (!isScheduled(habit, date)) {
    throw new HabitDayNotAllowedError('Ese día no toca este hábito.', 'date');
  }
}

/**
 * Días programados seguidos que se cumplieron, contando hacia atrás desde hoy.
 * Hoy sin hacer todavía no rompe la racha, y los días que no tocan se saltan.
 */
export function streak(
  habit: HabitCalendar,
  done: ReadonlySet<CalendarDate>,
  today: CalendarDate,
): number {
  let count = 0;
  let day = done.has(today) ? today : addDays(today, -1);
  while (!before(day, habit.startDate)) {
    if (isScheduled(habit, day)) {
      if (!done.has(day)) break;
      count += 1;
    }
    day = addDays(day, -1);
  }
  return count;
}
