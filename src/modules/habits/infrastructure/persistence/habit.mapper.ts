import { WEEK_ORDER, type Habit } from '../../domain/habit';
import type { HabitRow } from './habit.schema';

export function weekdaysToMask(weekdays: Habit['weekdays']): number {
  return weekdays.reduce<number>((mask, day) => mask | (1 << day), 0);
}

export function maskToWeekdays(mask: number): Habit['weekdays'] {
  return WEEK_ORDER.filter((day) => (mask & (1 << day)) !== 0);
}

export function toHabit(row: HabitRow): Habit {
  return { ...row, weekdays: maskToWeekdays(row.weekdays) };
}

export function toHabitRow(habit: Habit): HabitRow {
  return { ...habit, weekdays: weekdaysToMask(habit.weekdays) };
}
