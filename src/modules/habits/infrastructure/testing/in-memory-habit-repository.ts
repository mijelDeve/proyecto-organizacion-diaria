import type { CalendarDate } from '@/shared/domain/calendar-date';
import type { Habit } from '../../domain/habit';
import type { HabitCheck, HabitRepository } from '../../domain/habit-repository';

/** Repositorio en memoria para las pruebas unitarias. */
export class InMemoryHabitRepository implements HabitRepository {
  private rows = new Map<string, Habit>();
  /** Claves `habitId|fecha`. */
  private done = new Set<string>();

  async list() {
    return [...this.rows.values()].sort((a, b) => a.position - b.position);
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }

  async insert(habit: Habit) {
    this.rows.set(habit.id, habit);
  }

  async save(habit: Habit) {
    this.rows.set(habit.id, habit);
  }

  async swapPositions(a: Habit, b: Habit) {
    this.rows.set(a.id, { ...a, position: b.position });
    this.rows.set(b.id, { ...b, position: a.position });
  }

  async delete(id: string) {
    for (const key of this.done) if (key.startsWith(`${id}|`)) this.done.delete(key);
    return this.rows.delete(id);
  }

  async checks(habitIds: readonly string[], from: CalendarDate, to: CalendarDate) {
    const ids = new Set(habitIds);
    return [...this.done]
      .map((key): HabitCheck => {
        const [habitId, date] = key.split('|') as [string, string];
        return { habitId, date };
      })
      .filter((c) => ids.has(c.habitId) && c.date >= from && c.date <= to);
  }

  async setCheck(habitId: string, date: CalendarDate, done: boolean) {
    const key = `${habitId}|${date}`;
    if (done) this.done.add(key);
    else this.done.delete(key);
  }
}
