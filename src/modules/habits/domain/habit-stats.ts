import { addDays, type CalendarDate } from '@/shared/domain/calendar-date';
import { isScheduled, type HabitCalendar } from './habit-schedule';

/** Periodos del panel de progreso, en días. */
export const PROGRESS_RANGES = [30, 90, 365] as const;
export type ProgressRange = (typeof PROGRESS_RANGES)[number];

/** Días programados y cuántos de ellos se cumplieron. */
export type Tally = { done: number; scheduled: number };

export const emptyTally = (): Tally => ({ done: 0, scheduled: 0 });

/** Proporción de 0 a 1, o `null` si no había nada programado. */
export function rate(tally: Tally): number | null {
  return tally.scheduled === 0 ? null : tally.done / tally.scheduled;
}

/**
 * Cómo cuenta un día en las estadísticas. Hoy sin hacer todavía no cuenta como fallado
 * (aún hay tiempo); los días que no tocan y los futuros no cuentan.
 */
export function outcome(
  habit: HabitCalendar,
  date: CalendarDate,
  today: CalendarDate,
  done: boolean,
): 'done' | 'missed' | null {
  if (date > today || !isScheduled(habit, date)) return null;
  if (done) return 'done';
  return date === today ? null : 'missed';
}

/** Suma los días que cuentan entre `from` y `to`, ambos incluidos. */
export function tallyBetween(
  habit: HabitCalendar,
  done: ReadonlySet<CalendarDate>,
  from: CalendarDate,
  to: CalendarDate,
  today: CalendarDate,
): Tally {
  const tally = emptyTally();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const result = outcome(habit, day, today, done.has(day));
    if (result === null) continue;
    tally.scheduled += 1;
    if (result === 'done') tally.done += 1;
  }
  return tally;
}

/** La racha más larga de días programados cumplidos desde que se creó el hábito. */
export function bestStreak(
  habit: HabitCalendar,
  done: ReadonlySet<CalendarDate>,
  today: CalendarDate,
): number {
  let best = 0;
  let current = 0;
  for (let day = habit.startDate; day <= today; day = addDays(day, 1)) {
    const result = outcome(habit, day, today, done.has(day));
    if (result === 'done') best = Math.max(best, ++current);
    else if (result === 'missed') current = 0;
  }
  return best;
}

/** Semanas que muestra el historial de cada hábito (unos 3 meses). */
export const HISTORY_WEEKS = 13;
