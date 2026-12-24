import { setHabitPaused } from '../domain/habit';
import { HabitNotFoundError } from '../domain/habit-errors';
import { toHabitView, type HabitDeps, type HabitView } from './habit-view';

/** Pausar oculta el hábito sin borrar su historial; reanudar lo devuelve a su lugar. */
export async function pauseHabit(
  { habits, clock }: Pick<HabitDeps, 'habits' | 'clock'>,
  id: string,
  paused: boolean,
): Promise<HabitView> {
  const current = await habits.findById(id);
  if (!current) throw new HabitNotFoundError();
  const habit = setHabitPaused(current, paused, clock.now());
  if (habit !== current) await habits.save(habit);
  return toHabitView(habit);
}
