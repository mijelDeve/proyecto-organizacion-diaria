import { HabitNotFoundError } from '../domain/habit-errors';
import type { HabitDeps } from './habit-view';

export type ReorderDirection = 'up' | 'down';

/** Sube o baja un hábito un lugar entre los activos. En un extremo no hace nada. */
export async function reorderHabit(
  { habits }: Pick<HabitDeps, 'habits'>,
  id: string,
  direction: ReorderDirection,
): Promise<void> {
  const active = (await habits.list()).filter((h) => h.pausedAt === null);
  const index = active.findIndex((h) => h.id === id);
  if (index === -1) throw new HabitNotFoundError();
  const neighbor = active[direction === 'up' ? index - 1 : index + 1];
  if (neighbor) await habits.swapPositions(active[index]!, neighbor);
}
