import { HabitNotFoundError } from '../domain/habit-errors';
import type { HabitDeps } from './habit-view';

/** Elimina el hábito y todo su historial. */
export async function deleteHabit({ habits }: Pick<HabitDeps, 'habits'>, id: string) {
  if (!(await habits.delete(id))) throw new HabitNotFoundError();
}
