import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { closeDatabase, database } from '@/shared/infrastructure/database';
import { resetDatabase } from '@/shared/infrastructure/testing/database';
import { createHabit } from '../../application/create-habit';
import { deleteHabit } from '../../application/delete-habit';
import { getHabitsWeek } from '../../application/get-habits-week';
import { reorderHabit } from '../../application/reorder-habit';
import { setHabitCheck } from '../../application/set-habit-check';
import { DrizzleHabitRepository } from './drizzle-habit-repository';

let deps: { habits: DrizzleHabitRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(async () => {
  await resetDatabase();
  deps = {
    habits: new DrizzleHabitRepository(database()),
    // Miércoles 16 de diciembre de 2026 en Lima
    clock: new FixedClock(new Date('2026-12-16T15:00:00.000Z')),
    ids: new SequentialIds(),
  };
});

afterAll(() => closeDatabase());

describe('DrizzleHabitRepository', () => {
  it('guarda los días como máscara y conserva el orden', async () => {
    await createHabit(deps, { name: 'Leer', weekdays: [0, 1, 2, 3, 4, 5, 6] });
    const correr = await createHabit(deps, { name: 'Correr', weekdays: [6, 1, 3] });
    await reorderHabit(deps, correr.id, 'up');
    const week = await getHabitsWeek(deps);
    expect(week.habits.map((h) => [h.name, h.weekdays])).toEqual([
      ['Correr', [1, 3, 6]],
      ['Leer', [1, 2, 3, 4, 5, 6, 0]],
    ]);
  });

  it('marcar es idempotente, también a la vez', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: [0, 1, 2, 3, 4, 5, 6] });
    const input = { habitId: leer.id, date: '2026-12-16', done: true };
    await Promise.all([setHabitCheck(deps, input), setHabitCheck(deps, input)]);
    await setHabitCheck(deps, input);
    expect(await deps.habits.checks([leer.id], '2026-12-01', '2026-12-31')).toEqual([
      { habitId: leer.id, date: '2026-12-16' },
    ]);
    await setHabitCheck(deps, { ...input, done: false });
    expect(await deps.habits.checks([leer.id], '2026-12-01', '2026-12-31')).toEqual([]);
  });

  it('eliminar un hábito borra su historial', async () => {
    const leer = await createHabit(deps, { name: 'Leer', weekdays: [0, 1, 2, 3, 4, 5, 6] });
    await setHabitCheck(deps, { habitId: leer.id, date: '2026-12-16', done: true });
    await deleteHabit(deps, leer.id);
    expect(await deps.habits.checks([leer.id], '2026-12-01', '2026-12-31')).toEqual([]);
  });
});
