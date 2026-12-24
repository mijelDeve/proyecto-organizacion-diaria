import 'server-only';
import { and, asc, between, eq, inArray } from 'drizzle-orm';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import type { DatabaseExecutor } from '@/shared/infrastructure/database';
import type { Habit } from '../../domain/habit';
import type { HabitRepository } from '../../domain/habit-repository';
import { toHabit, toHabitRow } from './habit.mapper';
import { habitChecks, habits } from './habit.schema';

export class DrizzleHabitRepository implements HabitRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async list() {
    const rows = await this.db.select().from(habits).orderBy(asc(habits.position), asc(habits.id));
    return rows.map(toHabit);
  }

  async findById(id: string) {
    const [row] = await this.db.select().from(habits).where(eq(habits.id, id));
    return row ? toHabit(row) : null;
  }

  async insert(habit: Habit) {
    await this.db.insert(habits).values(toHabitRow(habit));
  }

  async save(habit: Habit) {
    const { id, ...fields } = toHabitRow(habit);
    await this.db.update(habits).set(fields).where(eq(habits.id, id));
  }

  async swapPositions(a: Habit, b: Habit) {
    await this.db.transaction(async (tx) => {
      await tx.update(habits).set({ position: b.position }).where(eq(habits.id, a.id));
      await tx.update(habits).set({ position: a.position }).where(eq(habits.id, b.id));
    });
  }

  async delete(id: string) {
    // ON DELETE CASCADE borra también su historial
    const deleted = await this.db
      .delete(habits)
      .where(eq(habits.id, id))
      .returning({ id: habits.id });
    return deleted.length > 0;
  }

  async checks(habitIds: readonly string[], from: CalendarDate, to: CalendarDate) {
    if (habitIds.length === 0) return [];
    return this.db
      .select({ habitId: habitChecks.habitId, date: habitChecks.date })
      .from(habitChecks)
      .where(and(inArray(habitChecks.habitId, [...habitIds]), between(habitChecks.date, from, to)));
  }

  async setCheck(habitId: string, date: CalendarDate, done: boolean, now: Date) {
    if (done) {
      await this.db
        .insert(habitChecks)
        .values({ habitId, date, createdAt: now })
        .onConflictDoNothing();
    } else {
      await this.db
        .delete(habitChecks)
        .where(and(eq(habitChecks.habitId, habitId), eq(habitChecks.date, date)));
    }
  }
}
