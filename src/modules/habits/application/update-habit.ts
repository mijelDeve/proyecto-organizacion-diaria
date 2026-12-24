import { editHabit, type HabitFields } from '../domain/habit';
import { HabitNotFoundError } from '../domain/habit-errors';
import { toHabitView, type HabitDeps, type HabitView } from './habit-view';

export async function updateHabit(
  { habits, clock }: Pick<HabitDeps, 'habits' | 'clock'>,
  id: string,
  fields: HabitFields,
): Promise<HabitView> {
  const current = await habits.findById(id);
  if (!current) throw new HabitNotFoundError();
  const habit = editHabit(current, fields, clock.now());
  await habits.save(habit);
  return toHabitView(habit);
}
