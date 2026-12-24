import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, weekday } from '@/shared/domain/calendar-date';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { bestStreak, rate } from '../domain/habit-stats';
import { InMemoryHabitRepository } from '../infrastructure/testing/in-memory-habit-repository';
import { createHabit } from './create-habit';
import { HISTORY_WEEKS } from '../domain/habit-stats';
import { getHabitsProgress } from './get-habits-progress';
import { setHabitCheck } from './set-habit-check';

const ALL = [0, 1, 2, 3, 4, 5, 6];
let deps: { habits: InMemoryHabitRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(() => {
  deps = {
    habits: new InMemoryHabitRepository(),
    clock: new FixedClock(new Date('2026-11-01T15:00:00.000Z')), // se crean el 1 de noviembre
    ids: new SequentialIds(),
  };
});

/** Marca hecho cada día de `from` a `to` que cumpla `keep`. */
async function mark(habitId: string, from: string, to: string, keep = (_d: string) => true) {
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (keep(day)) await setHabitCheck(deps, { habitId, date: day, done: true });
  }
}

describe('estadísticas', () => {
  it('la mejor racha recorre todo el historial', () => {
    const calendar = { weekdays: [0, 1, 2, 3, 4, 5, 6] as const, startDate: '2026-12-01' };
    const done = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']);
    expect(bestStreak({ ...calendar, weekdays: [...calendar.weekdays] }, done, '2026-12-06')).toBe(
      3,
    );
    expect(rate({ done: 0, scheduled: 0 })).toBeNull();
    expect(rate({ done: 3, scheduled: 4 })).toBe(0.75);
  });
});

describe('progreso', () => {
  it('suma el periodo, compara con el anterior y cuenta días perfectos', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    const correr = await createHabit(deps, { name: 'Correr', weekdays: [1, 3, 5] }); // L, X, V
    // Hoy: miércoles 16 de diciembre de 2026
    deps.clock.set('2026-12-16T15:00:00.000Z');
    // Periodo anterior (17 oct–16 nov): Leer solo del 1 al 16 de noviembre, la mitad
    await mark(leer.id, '2026-11-01', '2026-11-16', (d) => Number(d.slice(8)) % 2 === 0);
    // Periodo actual (17 nov–16 dic): Leer todos los días salvo el 10 de diciembre; hoy sin hacer
    await mark(leer.id, '2026-11-17', '2026-12-15', (d) => d !== '2026-12-10');
    await mark(correr.id, '2026-11-17', '2026-12-15', (d) => [1, 3, 5].includes(weekday(d)));

    const progress = await getHabitsProgress(deps, 30);
    expect(progress.from).toBe('2026-11-17');
    const [leerRow, correrRow] = progress.habits;
    // 29 días programados hasta ayer (hoy sin hacer no cuenta), 28 hechos
    expect(leerRow?.tally).toEqual({ done: 28, scheduled: 29 });
    expect(leerRow?.streak).toBe(5); // del 11 al 15
    expect(leerRow?.bestStreak).toBe(24); // del 16 nov al 9 dic
    expect(correrRow?.tally.done).toBe(correrRow?.tally.scheduled);
    expect(progress.tally).toEqual({
      done: 28 + correrRow!.tally.done,
      scheduled: 29 + correrRow!.tally.scheduled,
    });
    expect(progress.previousTally).toEqual({ done: 8, scheduled: 16 + 7 }); // Correr: 7 días L/X/V del 1 al 16 nov
    // Todos los días contados fueron perfectos salvo el 10 de diciembre
    expect(progress.countedDays).toBe(29);
    expect(progress.perfectDays).toBe(28);
    expect(progress.weekdays.map((w) => w.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('el historial tiene 13 semanas de lunes a domingo, con hoy pendiente', async () => {
    deps.clock.set('2026-12-16T15:00:00.000Z');
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: false });
    const { habits, weeks } = await getHabitsProgress(deps, 30);
    const history = habits[0]!.history;
    expect(history).toHaveLength(HISTORY_WEEKS);
    expect(history[HISTORY_WEEKS - 1]!.map((d) => d.state)).toEqual([
      'off', // lun 14, antes de crearse
      'off',
      'pending', // hoy
      'future',
      'future',
      'future',
      'future',
    ]);
    expect(weeks.at(-1)).toMatchObject({ weekStart: '2026-12-14', done: 0, scheduled: 0 });
  });
});
