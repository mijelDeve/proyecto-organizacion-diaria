import { describe, expect, it } from 'vitest';
import { editHabit, newHabit, setHabitPaused } from './habit';
import { HabitDayNotAllowedError, HabitValidationError } from './habit-errors';
import {
  assertCanCheck,
  dayState,
  isScheduled,
  streak,
  type HabitCalendar,
} from './habit-schedule';

const now = new Date('2026-12-21T15:00:00.000Z');
const id = '00000000-0000-4000-8000-000000000001';

// 2026-12-21 es lunes
const daily: HabitCalendar = { weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2026-12-01' };
const weekdaysOnly: HabitCalendar = { weekdays: [1, 2, 3, 4, 5], startDate: '2026-12-01' };

describe('Habit', () => {
  it('normaliza el nombre y ordena los días de lunes a domingo', () => {
    const habit = newHabit(id, { name: '  Leer   20 min ', weekdays: [0, 3, 1, 3] }, 1, now);
    expect(habit).toMatchObject({ name: 'Leer 20 min', weekdays: [1, 3, 0], pausedAt: null });
  });

  it('rechaza nombre vacío o largo y días vacíos o inválidos', () => {
    expect(() => newHabit(id, { name: '  ', weekdays: [1] }, 1, now)).toThrow(HabitValidationError);
    expect(() => newHabit(id, { name: 'x'.repeat(61), weekdays: [1] }, 1, now)).toThrow('60');
    expect(() => newHabit(id, { name: 'Leer', weekdays: [] }, 1, now)).toThrow('al menos un día');
    expect(() => newHabit(id, { name: 'Leer', weekdays: [7] }, 1, now)).toThrow(
      HabitValidationError,
    );
    expect(() => newHabit(id, { name: 'Leer', weekdays: [1.5] }, 1, now)).toThrow(
      HabitValidationError,
    );
  });

  it('se edita y se pausa sin perder su creación', () => {
    const habit = newHabit(id, { name: 'Leer', weekdays: [1] }, 1, now);
    const later = new Date('2026-12-22T15:00:00.000Z');
    const edited = editHabit(habit, { name: 'Correr', weekdays: [2, 4] }, later);
    expect(edited).toMatchObject({
      name: 'Correr',
      weekdays: [2, 4],
      createdAt: now,
      updatedAt: later,
    });
    const paused = setHabitPaused(edited, true, later);
    expect(paused.pausedAt).toEqual(later);
    expect(setHabitPaused(paused, true, now)).toBe(paused);
    expect(setHabitPaused(paused, false, later).pausedAt).toBeNull();
  });
});

describe('calendario del hábito', () => {
  it('toca solo sus días y desde su creación', () => {
    expect(isScheduled(weekdaysOnly, '2026-12-21')).toBe(true); // lunes
    expect(isScheduled(weekdaysOnly, '2026-12-26')).toBe(false); // sábado
    expect(isScheduled(daily, '2026-11-30')).toBe(false); // antes de crearse
  });

  it('distingue hecho, pendiente, no toca y futuro', () => {
    expect(dayState(daily, '2026-12-21', '2026-12-21', true)).toBe('done');
    expect(dayState(daily, '2026-12-20', '2026-12-21', false)).toBe('pending');
    expect(dayState(weekdaysOnly, '2026-12-20', '2026-12-21', false)).toBe('off');
    expect(dayState(daily, '2026-12-22', '2026-12-21', false)).toBe('future');
  });

  it('no deja marcar días futuros ni días que no tocan', () => {
    expect(() => assertCanCheck(daily, '2026-12-22', '2026-12-21')).toThrow(
      HabitDayNotAllowedError,
    );
    expect(() => assertCanCheck(weekdaysOnly, '2026-12-20', '2026-12-21')).toThrow('no toca');
    expect(() => assertCanCheck(daily, '2026-11-30', '2026-12-21')).toThrow('no toca');
    expect(() => assertCanCheck(daily, '2026-12-15', '2026-12-21')).not.toThrow();
  });
});

describe('racha', () => {
  const done = (...dates: string[]) => new Set(dates);

  it('cuenta los días seguidos hasta hoy', () => {
    expect(streak(daily, done('2026-12-19', '2026-12-20', '2026-12-21'), '2026-12-21')).toBe(3);
    expect(streak(daily, done('2026-12-18', '2026-12-20', '2026-12-21'), '2026-12-21')).toBe(2);
    expect(streak(daily, done(), '2026-12-21')).toBe(0);
  });

  it('hoy sin hacer todavía no rompe la racha', () => {
    expect(streak(daily, done('2026-12-19', '2026-12-20'), '2026-12-21')).toBe(2);
    // pero ayer sin hacer, sí
    expect(streak(daily, done('2026-12-19'), '2026-12-21')).toBe(0);
  });

  it('salta los días que no tocan', () => {
    // Lunes a viernes: el fin de semana no la rompe
    expect(streak(weekdaysOnly, done('2026-12-17', '2026-12-18', '2026-12-21'), '2026-12-21')).toBe(
      3,
    );
  });

  it('no cuenta antes de la creación', () => {
    const recent: HabitCalendar = { weekdays: daily.weekdays, startDate: '2026-12-20' };
    expect(streak(recent, done('2026-12-19', '2026-12-20', '2026-12-21'), '2026-12-21')).toBe(2);
  });
});
