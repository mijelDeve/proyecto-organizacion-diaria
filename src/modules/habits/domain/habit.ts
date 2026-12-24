import { HabitValidationError } from './habit-errors';

export const HABIT_NAME_MAX = 60;

/** Día de la semana: 0 = domingo … 6 = sábado, como `weekday()` de `calendar-date`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Orden en que se muestran los días: la semana empieza el lunes. */
export const WEEK_ORDER: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export type Habit = Readonly<{
  id: string;
  name: string;
  /** Días en que toca, sin repetir, en orden de lunes a domingo. Nunca vacío. */
  weekdays: readonly Weekday[];
  /** Orden en la pantalla, de menor a mayor. */
  position: number;
  /** Pausado: se oculta, pero conserva su historial. */
  pausedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export type HabitFields = { name: string; weekdays: readonly number[] };

function isWeekday(value: number): value is Weekday {
  return Number.isInteger(value) && value >= 0 && value <= 6;
}

function name(value: string): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) throw new HabitValidationError('Escribe un nombre.', 'name');
  if (normalized.length > HABIT_NAME_MAX) {
    throw new HabitValidationError(`El nombre admite hasta ${HABIT_NAME_MAX} caracteres.`, 'name');
  }
  return normalized;
}

function weekdays(values: readonly number[]): Weekday[] {
  if (!values.every(isWeekday)) {
    throw new HabitValidationError('Elige días de la semana válidos.', 'weekdays');
  }
  const chosen = new Set<number>(values);
  if (chosen.size === 0) {
    throw new HabitValidationError('Elige al menos un día.', 'weekdays');
  }
  return WEEK_ORDER.filter((day) => chosen.has(day));
}

export function newHabit(id: string, fields: HabitFields, position: number, now: Date): Habit {
  return {
    id,
    name: name(fields.name),
    weekdays: weekdays(fields.weekdays),
    position,
    pausedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function editHabit(habit: Habit, fields: HabitFields, now: Date): Habit {
  return { ...habit, name: name(fields.name), weekdays: weekdays(fields.weekdays), updatedAt: now };
}

export function setHabitPaused(habit: Habit, paused: boolean, now: Date): Habit {
  if (paused === (habit.pausedAt !== null)) return habit;
  return { ...habit, pausedAt: paused ? now : null, updatedAt: now };
}
