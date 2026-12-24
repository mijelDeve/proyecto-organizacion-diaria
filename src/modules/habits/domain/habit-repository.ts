import type { CalendarDate } from '@/shared/domain/calendar-date';
import type { Habit } from './habit';

/** Un día cumplido de un hábito. */
export type HabitCheck = { habitId: string; date: CalendarDate };

/** Puerto de salida del módulo de hábitos. */
export interface HabitRepository {
  /** Todos, pausados incluidos, ordenados por `position`. */
  list(): Promise<Habit[]>;
  findById(id: string): Promise<Habit | null>;
  insert(habit: Habit): Promise<void>;
  save(habit: Habit): Promise<void>;
  /** Cambia de lugar dos hábitos a la vez. */
  swapPositions(a: Habit, b: Habit): Promise<void>;
  /** Borra también su historial. Devuelve `false` si no existía. */
  delete(id: string): Promise<boolean>;
  /** Días cumplidos de esos hábitos entre `from` y `to`, ambos incluidos. */
  checks(habitIds: readonly string[], from: CalendarDate, to: CalendarDate): Promise<HabitCheck[]>;
  /** Marca o desmarca un día. Es idempotente: marcar dos veces deja un solo registro. */
  setCheck(habitId: string, date: CalendarDate, done: boolean, now: Date): Promise<void>;
}
