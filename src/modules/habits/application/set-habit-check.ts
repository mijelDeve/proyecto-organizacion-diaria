import type { CalendarDate } from '@/shared/domain/calendar-date';
import { today } from '@/shared/domain/clock';
import { HabitDayNotAllowedError, HabitNotFoundError } from '../domain/habit-errors';
import { assertCanCheck } from '../domain/habit-schedule';
import { calendarOf, type HabitDeps } from './habit-view';

export type SetHabitCheckInput = { habitId: string; date: CalendarDate; done: boolean };

/** Marca o desmarca un día de un hábito. Se pueden corregir días pasados, nunca futuros. */
export async function setHabitCheck(
  { habits, clock }: Pick<HabitDeps, 'habits' | 'clock'>,
  { habitId, date, done }: SetHabitCheckInput,
): Promise<void> {
  const habit = await habits.findById(habitId);
  if (!habit) throw new HabitNotFoundError();
  if (habit.pausedAt !== null) {
    throw new HabitDayNotAllowedError('El hábito está pausado: reanúdalo para marcarlo.');
  }
  assertCanCheck(calendarOf(habit, clock), date, today(clock));
  await habits.setCheck(habit.id, date, done, clock.now());
}
