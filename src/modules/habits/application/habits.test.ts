import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { HabitDayNotAllowedError, HabitNotFoundError } from '../domain/habit-errors';
import { InMemoryHabitRepository } from '../infrastructure/testing/in-memory-habit-repository';
import { createHabit } from './create-habit';
import { deleteHabit } from './delete-habit';
import { getHabitsWeek } from './get-habits-week';
import { pauseHabit } from './pause-habit';
import { reorderHabit } from './reorder-habit';
import { setHabitCheck } from './set-habit-check';
import { updateHabit } from './update-habit';

const ALL = [0, 1, 2, 3, 4, 5, 6];
let deps: { habits: InMemoryHabitRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(() => {
  deps = {
    habits: new InMemoryHabitRepository(),
    // Miércoles 16 de diciembre de 2026, 10:00 en Lima
    clock: new FixedClock(new Date('2026-12-16T15:00:00.000Z')),
    ids: new SequentialIds(),
  };
});

const names = async () => (await getHabitsWeek(deps)).habits.map((h) => h.name);

describe('hábitos', () => {
  it('se crean al final y se editan', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    await createHabit(deps, { name: 'Correr', weekdays: [1, 3, 5] });
    expect(await names()).toEqual(['Leer', 'Correr']);
    expect(await updateHabit(deps, leer.id, { name: 'Leer 20 min', weekdays: [1] })).toMatchObject({
      name: 'Leer 20 min',
      weekdays: [1],
    });
  });

  it('suben y bajan entre los activos', async () => {
    const a = await createHabit(deps, { name: 'A', weekdays: ALL });
    const b = await createHabit(deps, { name: 'B', weekdays: ALL });
    const c = await createHabit(deps, { name: 'C', weekdays: ALL });
    await reorderHabit(deps, c.id, 'up');
    expect(await names()).toEqual(['A', 'C', 'B']);
    await reorderHabit(deps, a.id, 'up'); // ya está arriba
    await pauseHabit(deps, c.id, true);
    await reorderHabit(deps, b.id, 'up'); // salta al pausado
    expect(await names()).toEqual(['B', 'A']);
    await expect(reorderHabit(deps, '00000000-0000-4000-8000-999999999999', 'up')).rejects.toThrow(
      HabitNotFoundError,
    );
  });

  it('pausar oculta el hábito y conserva su historial', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: true });
    await pauseHabit(deps, leer.id, true);
    const week = await getHabitsWeek(deps);
    expect(week.habits).toEqual([]);
    expect(week.paused).toEqual([expect.objectContaining({ name: 'Leer', paused: true })]);
    await expect(
      setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: false }),
    ).rejects.toThrow('pausado');
    await pauseHabit(deps, leer.id, false);
    expect((await getHabitsWeek(deps)).habits[0]?.today).toBe('done');
  });

  it('eliminar borra el hábito', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    await deleteHabit(deps, leer.id);
    await expect(deleteHabit(deps, leer.id)).rejects.toThrow(HabitNotFoundError);
    expect(await names()).toEqual([]);
  });
});

describe('marcar días', () => {
  it('se marca hoy y se corrigen días pasados, nunca futuros', async () => {
    deps.clock.set('2026-12-10T15:00:00.000Z'); // se crea el jueves 10
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    deps.clock.set('2026-12-16T15:00:00.000Z');
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: true });
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: true }); // idempotente
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-14', done: true });
    await expect(
      setHabitCheck(deps, { habitId: leer.id, date: '2026-12-17', done: true }),
    ).rejects.toThrow(HabitDayNotAllowedError);
    await expect(
      setHabitCheck(deps, { habitId: leer.id, date: '2026-12-09', done: true }),
    ).rejects.toThrow('no toca');

    const [row] = (await getHabitsWeek(deps)).habits;
    expect(row?.days.map((d) => d.state)).toEqual([
      'done', // lun 14
      'pending', // mar 15
      'done', // mié 16 (hoy)
      'future',
      'future',
      'future',
      'future',
    ]);
    expect(row?.streak).toBe(1);
    expect(await deps.habits.checks([leer.id], '2026-12-01', '2026-12-31')).toHaveLength(2);
  });

  it('un día que no toca no se marca', async () => {
    const correr = await createHabit(deps, { name: 'Correr', weekdays: [1, 3, 5] });
    await expect(
      setHabitCheck(deps, { habitId: correr.id, date: '2026-12-15', done: true }), // martes
    ).rejects.toThrow('no toca');
  });
});

describe('semana', () => {
  it('va de lunes a domingo y navega hacia atrás, no al futuro', async () => {
    const week = await getHabitsWeek(deps);
    expect(week).toMatchObject({
      today: '2026-12-16',
      weekStart: '2026-12-14',
      isCurrentWeek: true,
      previousWeek: '2026-12-07',
      nextWeek: null,
    });
    expect(week.days).toHaveLength(7);
    expect(week.days[6]).toBe('2026-12-20');

    const past = await getHabitsWeek(deps, { week: '2026-12-09' });
    expect(past).toMatchObject({
      weekStart: '2026-12-07',
      isCurrentWeek: false,
      nextWeek: '2026-12-14',
    });
    expect((await getHabitsWeek(deps, { week: '2027-03-01' })).weekStart).toBe('2026-12-14');
  });

  it('la racha llega desde semanas anteriores', async () => {
    deps.clock.set('2026-12-01T15:00:00.000Z');
    const leer = await createHabit(deps, { name: 'Leer', weekdays: ALL });
    deps.clock.set('2026-12-16T15:00:00.000Z');
    for (let day = 8; day <= 15; day++) {
      const date = `2026-12-${String(day).padStart(2, '0')}`;
      await setHabitCheck(deps, { habitId: leer.id, date, done: true });
    }
    const [row] = (await getHabitsWeek(deps)).habits;
    expect(row?.streak).toBe(8); // del 8 al 15; hoy todavía no la rompe
    expect(row?.today).toBe('pending');
  });
});
