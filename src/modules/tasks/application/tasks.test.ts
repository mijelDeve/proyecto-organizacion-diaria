import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { TaskCategoryNotFoundError, TaskNotFoundError } from '../domain/task-errors';
import { InMemoryTaskRepository } from '../infrastructure/testing/in-memory-task-repository';
import { createTask } from './create-task';
import { deleteTask } from './delete-task';
import { moveTask } from './move-task';
import { updateTask } from './update-task';

let tasks: InMemoryTaskRepository;
let clock: FixedClock;
let deps: { tasks: InMemoryTaskRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(() => {
  tasks = new InMemoryTaskRepository();
  clock = new FixedClock();
  deps = { tasks, clock, ids: new SequentialIds() };
});

const create = async (title: string, extra: Parameters<typeof createTask>[1] = { title }) =>
  (await createTask(deps, { ...extra, title })).task;

const column = (status: string) =>
  tasks
    .all()
    .filter((t) => t.status === status)
    .sort((a, b) => a.position - b.position)
    .map((t) => t.title);

describe('crear tarea', () => {
  it('basta con el título y va al inicio de su columna', async () => {
    await create('A');
    await create('B');
    const c = await create('C');
    expect(c).toMatchObject({ status: 'todo', priority: 'medium', source: 'manual' });
    expect(column('todo')).toEqual(['C', 'B', 'A']);
  });

  it('es idempotente por externalId para los servicios', async () => {
    const input = { title: 'Propuesta', externalId: 'p-1' };
    const first = await createTask(deps, input, 'proyectos');
    const second = await createTask(deps, { ...input, title: 'Otro título' }, 'proyectos');
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.task.id).toBe(first.task.id);
    expect(second.task.title).toBe('Propuesta');
    expect(tasks.all()).toHaveLength(1);
    // El mismo externalId en otro servicio es otra tarea
    expect((await createTask(deps, input, 'compras')).created).toBe(true);
  });

  it('si la inserción choca con la restricción única, devuelve la tarea ganadora', async () => {
    const winner = await createTask(deps, { title: 'Ganadora', externalId: 'x' }, 'proyectos');
    // Simula la carrera: la búsqueda inicial no la ve, pero la inserción falla por duplicado
    const original = tasks.findByExternalId.bind(tasks);
    let calls = 0;
    tasks.findByExternalId = async (...args) => (calls++ === 0 ? null : original(...args));
    const result = await createTask(deps, { title: 'Perdedora', externalId: 'x' }, 'proyectos');
    expect(result).toMatchObject({ created: false, task: { id: winner.task.id } });
    expect(tasks.all()).toHaveLength(1);
  });

  it('rechaza una categoría inexistente', async () => {
    tasks.knownCategoryIds = new Set();
    await expect(
      create('A', { title: 'A', categoryId: '11111111-1111-4111-8111-111111111111' }),
    ).rejects.toThrow(TaskCategoryNotFoundError);
  });
});

describe('editar tarea', () => {
  it('cambia solo lo enviado; null vacía y el estado nuevo va al inicio del destino', async () => {
    const a = await create('A', { title: 'A', dueDate: '2026-12-22', description: 'nota' });
    const b = await create('B');
    await updateTask(deps, { id: b.id, changes: { status: 'done' } });
    const updated = await updateTask(deps, {
      id: a.id,
      changes: { dueDate: null, status: 'done', priority: 'high' },
    });
    expect(updated).toMatchObject({ dueDate: null, description: 'nota', priority: 'high' });
    expect(updated.completedAt).not.toBeNull();
    expect(column('done')).toEqual(['A', 'B']);

    const reopened = await updateTask(deps, { id: a.id, changes: { status: 'todo' } });
    expect(reopened.completedAt).toBeNull();
  });

  it('un servicio no puede editar ni borrar tareas ajenas', async () => {
    const manual = await create('Mía');
    await expect(
      updateTask(deps, { id: manual.id, changes: { title: 'X' } }, { source: 'proyectos' }),
    ).rejects.toThrow(TaskNotFoundError);
    await expect(deleteTask(deps, manual.id, { source: 'proyectos' })).rejects.toThrow(
      TaskNotFoundError,
    );
    await deleteTask(deps, manual.id);
    expect(tasks.all()).toHaveLength(0);
    await expect(deleteTask(deps, manual.id)).rejects.toThrow(TaskNotFoundError);
  });
});

describe('mover tarea', () => {
  it('se coloca entre sus vecinas, después de una o al inicio', async () => {
    const c = await create('C');
    const b = await create('B');
    const a = await create('A'); // todo: A B C

    await moveTask(deps, { taskId: c.id, status: 'todo', previousTaskId: a.id, nextTaskId: b.id });
    expect(column('todo')).toEqual(['A', 'C', 'B']);

    await moveTask(deps, { taskId: a.id, status: 'todo', previousTaskId: b.id, nextTaskId: null });
    expect(column('todo')).toEqual(['C', 'B', 'A']);

    await moveTask(deps, {
      taskId: b.id,
      status: 'in_progress',
      previousTaskId: null,
      nextTaskId: null,
    });
    expect(column('in_progress')).toEqual(['B']);

    await moveTask(deps, {
      taskId: a.id,
      status: 'in_progress',
      previousTaskId: null,
      nextTaskId: b.id,
    });
    expect(column('in_progress')).toEqual(['A', 'B']);
    expect(column('todo')).toEqual(['C']);
  });

  it('al moverla a Hecho se completa', async () => {
    const a = await create('A');
    const moved = await moveTask(deps, {
      taskId: a.id,
      status: 'done',
      previousTaskId: null,
      nextTaskId: null,
    });
    expect(moved.completedAt).toBe(clock.now().toISOString());
  });

  it('renumbera la columna cuando no queda espacio entre las vecinas', async () => {
    const x = await create('X');
    const b = await create('B');
    const a = await create('A');
    // Fuerza dos vecinas sin espacio entre ellas
    await tasks.save({ ...(await tasks.findById(a.id))!, position: 1 });
    await tasks.save({ ...(await tasks.findById(b.id))!, position: 1 + Number.EPSILON });

    await moveTask(deps, { taskId: x.id, status: 'todo', previousTaskId: a.id, nextTaskId: b.id });
    expect(column('todo')).toEqual(['A', 'X', 'B']);
    const positions = tasks
      .all()
      .map((t) => t.position)
      .sort((p, q) => p - q);
    // X, A, B se renumeran a 1024, 2048, 3072 y luego X queda entre A y B
    expect(positions).toEqual([2048, 2560, 3072]);
  });

  it('ignora vecinas de otra columna o inexistentes', async () => {
    const a = await create('A');
    const other = await create('Otra', { title: 'Otra', status: 'done' });
    await moveTask(deps, {
      taskId: a.id,
      status: 'in_progress',
      previousTaskId: other.id,
      nextTaskId: '99999999-9999-4999-8999-999999999999',
    });
    expect(column('in_progress')).toEqual(['A']);
  });
});

describe('consultas de un servicio', () => {
  it('pagina por updatedAt e id y solo ve sus tareas', async () => {
    const { listSourceTasks } = await import('./list-source-tasks');
    const { getTask } = await import('./get-task');
    for (let i = 0; i < 5; i++) {
      clock.advance(1000);
      await createTask(deps, { title: `P${i}`, externalId: `p-${i}` }, 'proyectos');
    }
    const manual = await create('Manual');

    const first = await listSourceTasks(deps, { source: 'proyectos', limit: 2 });
    expect(first.items.map((t) => t.title)).toEqual(['P0', 'P1']);
    const second = await listSourceTasks(deps, {
      source: 'proyectos',
      limit: 2,
      after: { updatedAt: new Date(first.next!.updatedAt), id: first.next!.id },
    });
    expect(second.items.map((t) => t.title)).toEqual(['P2', 'P3']);
    const last = await listSourceTasks(deps, {
      source: 'proyectos',
      limit: 2,
      after: { updatedAt: new Date(second.next!.updatedAt), id: second.next!.id },
    });
    expect(last.items.map((t) => t.title)).toEqual(['P4']);
    expect(last.next).toBeNull();

    await expect(getTask(deps, manual.id, { source: 'proyectos' })).rejects.toThrow(
      TaskNotFoundError,
    );
  });
});
