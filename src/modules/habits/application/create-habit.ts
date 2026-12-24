import { newHabit, type HabitFields } from '../domain/habit';
import { toHabitView, type HabitDeps, type HabitView } from './habit-view';

export async function createHabit(
  { habits, clock, ids }: HabitDeps,
  fields: HabitFields,
): Promise<HabitView> {
  const existing = await habits.list();
  // Un hábito nuevo va al final
  const position = Math.max(0, ...existing.map((h) => h.position)) + 1;
  const habit = newHabit(ids.next(), fields, position, clock.now());
  await habits.insert(habit);
  return toHabitView(habit);
}
