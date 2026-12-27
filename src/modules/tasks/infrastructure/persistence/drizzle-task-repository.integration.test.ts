import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DrizzleCategoryRepository } from '@/modules/categories/infrastructure/persistence/drizzle-category-repository';
import { newCategory } from '@/modules/categories/domain/category';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { closeDatabase, database } from '@/shared/infrastructure/database';
import { resetDatabase } from '@/shared/infrastructure/testing/database';
import { createTask } from '../../application/create-task';
import { listTasks } from '../../application/list-tasks';
import { moveTask } from '../../application/move-task';
import { updateTask } from '../../application/update-task';
import { newTask, type Task } from '../../domain/task';
import { matchesCriteria, type TaskCriteria } from '../../domain/task-criteria';
import { TaskCategoryNotFoundError } from '../../domain/task-errors';
import { DrizzleTaskRepository } from './drizzle-task-repository';

const NOW = new Date('2026-12-21T15:00:00Z');
const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';
let repo: DrizzleTaskRepository;
let clock: FixedClock;
let ids: SequentialIds;

beforeEach(async () => {
  await resetDatabase();
  repo = new DrizzleTaskRepository(database());
  clock = new FixedClock(NOW, 'America/Lima');
  ids = new SequentialIds();
  await new DrizzleCategoryRepository(database()).insert(
    newCategory(CATEGORY_ID, { name: 'Trabajo', color: 'blue' }, NOW),
  );
});

afterAll(() => closeDatabase());

function task(title: string, extra: Partial<Task> = {}): Task {
  return {
    ...newTask({ id: ids.next(), title, source: 'manual', position: 0, now: NOW }),
    ...extra,
  };
}

describe('DrizzleTaskRepository', () => {
  it('guarda y lee todos los campos, con la fecha como cadena YYYY-MM-DD', async () => {
    const original = task('Completa', {
      description: 'Notas',
      priority: 'high',
      dueDate: '2026-12-31',
      categoryId: CATEGORY_ID,
      position: -1536.5,
      source: 'proyectos',
      externalId: 'p-1',
      externalUrl: 'https://proyectos.example.com/1',
      subtasks: [
        { title: 'Segunda', done: true },
        { title: 'Primera', done: false },
      ],
    });
    expect(await repo.insert(original)).toBe('inserted');
    expect(await repo.findById(original.id)).toEqual(original);
    expect(await repo.findByExternalId('proyectos', 'p-1')).toEqual(original);

    const edited = { ...original, subtasks: [{ title: 'Única', done: true }] };
    await repo.save(edited);
    expect(await repo.findById(original.id)).toEqual(edited);
  });

  it('filtra igual que la regla de dominio', async () => {
    const fixtures = [
      task('Vencida', { dueDate: '2026-12-19' }),
      task('Hoy alta', { dueDate: '2026-12-21', priority: 'high', categoryId: CATEGORY_ID }),
      task('Mañana', { dueDate: '2026-12-22' }),
      task('En 6 días', { dueDate: '2026-12-27' }),
      task('En 7 días', { dueDate: '2026-12-28' }),
      task('Sin fecha 100%'),
      task('Hecha hoy', { status: 'done', completedAt: new Date('2026-12-21T14:00:00Z') }),
      task('Hecha vencida', {
        status: 'done',
        dueDate: '2026-12-01',
        completedAt: new Date('2026-12-02T00:00:00Z'),
      }),
      task('Externa', { source: 'proyectos', externalId: 'x', dueDate: '2026-12-21' }),
    ];
    for (const fixture of fixtures) await repo.insert(fixture);

    const since = new Date('2026-12-14T15:00:00Z');
    const cases: TaskCriteria[] = [
      {
        date: {
          kind: 'today',
          today: '2026-12-21',
          completedSince: new Date('2026-12-21T05:00:00Z'),
        },
      },
      { date: { kind: 'upcoming', today: '2026-12-21', until: '2026-12-27' } },
      { date: { kind: 'on', date: '2026-12-22' } },
      { date: { kind: 'none' }, completedSince: since },
      { date: { kind: 'all' }, completedSince: since },
      { date: { kind: 'all' } },
      { date: { kind: 'all' }, categoryId: CATEGORY_ID, priority: 'high' },
      { date: { kind: 'all' }, source: 'proyectos' },
      { date: { kind: 'all' }, search: 'HOY' },
      { date: { kind: 'all' }, search: '100%' },
      { date: { kind: 'all' }, search: '%' },
    ];
    for (const criteria of cases) {
      const fromDb = (await repo.list(criteria)).map((t) => t.title).sort();
      const expected = fixtures
        .filter((t) => matchesCriteria(t, criteria))
        .map((t) => t.title)
        .sort();
      expect(fromDb, JSON.stringify(criteria)).toEqual(expected);
    }
  });

  it('crear con el mismo externalId a la vez deja una sola tarea', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        createTask(
          { tasks: repo, clock, ids },
          { title: `Intento ${i}`, externalId: 'misma' },
          'proyectos',
        ),
      ),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.task.id)).size).toBe(1);
    expect(await repo.list({ date: { kind: 'all' } })).toHaveLength(1);
  });

  it('rechaza una categoría inexistente y, al borrar la categoría, conserva sus tareas', async () => {
    await expect(
      createTask(
        { tasks: repo, clock, ids },
        { title: 'A', categoryId: '22222222-2222-4222-8222-222222222222' },
      ),
    ).rejects.toThrow(TaskCategoryNotFoundError);

    const { task: created } = await createTask(
      { tasks: repo, clock, ids },
      { title: 'Con categoría', categoryId: CATEGORY_ID },
    );
    expect(await repo.countByCategory()).toEqual({ [CATEGORY_ID]: 1 });
    await new DrizzleCategoryRepository(database()).delete(CATEGORY_ID);
    expect((await repo.findById(created.id))?.categoryId).toBeNull();
  });

  it('mueve, renumera la columna y conserva el orden', async () => {
    const deps = { tasks: repo, clock, ids };
    const x = (await createTask(deps, { title: 'X' })).task;
    const b = (await createTask(deps, { title: 'B' })).task;
    const a = (await createTask(deps, { title: 'A' })).task;
    await repo.save({ ...(await repo.findById(a.id))!, position: 1 });
    await repo.save({ ...(await repo.findById(b.id))!, position: 1 + Number.EPSILON });

    await moveTask(deps, { taskId: x.id, status: 'todo', previousTaskId: a.id, nextTaskId: b.id });
    const board = await listTasks(deps, { date: { kind: 'all' } });
    expect(board.columns.todo.map((t) => t.title)).toEqual(['A', 'X', 'B']);
    expect(board.columns.todo.map((t) => t.position)).toEqual([2048, 2560, 3072]);
  });

  it('revierte la transacción si algo falla', async () => {
    const a = task('A');
    await repo.insert(a);
    await expect(
      repo.transaction(async (tx) => {
        await tx.save({ ...a, title: 'Cambiada' });
        throw new Error('falla');
      }),
    ).rejects.toThrow('falla');
    expect((await repo.findById(a.id))?.title).toBe('A');
  });

  it('una tarea de hoy sigue en Hoy a las 23:30 en APP_TIMEZONE', async () => {
    const deps = { tasks: repo, clock, ids };
    await createTask(deps, { title: 'Para hoy', dueDate: '2026-12-21' });
    const done = (await createTask(deps, { title: 'Hecha' })).task;
    await updateTask(deps, { id: done.id, changes: { status: 'done' } });

    clock.set('2026-12-22T04:30:00Z'); // 23:30 del 21 en Lima
    const board = await listTasks(deps, { date: { kind: 'today' } });
    expect(board.today).toBe('2026-12-21');
    expect(board.groups.map((g) => [g.kind, g.tasks.map((t) => t.title)])).toEqual([
      ['today', ['Para hoy']],
      ['done', ['Hecha']],
    ]);
  });

  it('lista los orígenes externos', async () => {
    await repo.insert(task('M'));
    await repo.insert(task('P', { source: 'proyectos', externalId: '1' }));
    await repo.insert(task('C', { source: 'compras', externalId: '1' }));
    await repo.insert(task('W', { source: 'proyectos', externalId: '2', sourceGroup: 'Web' }));
    await repo.insert(task('A', { source: 'proyectos', externalId: '3', sourceGroup: 'App' }));
    expect(await repo.listExternalSources()).toEqual([
      { source: 'compras', groups: [] },
      { source: 'proyectos', groups: ['App', 'Web'] },
    ]);
  });
});
