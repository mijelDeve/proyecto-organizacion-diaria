import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '@/shared/domain/testing';
import { newTask, type Task } from '../domain/task';
import { InMemoryTaskRepository } from '../infrastructure/testing/in-memory-task-repository';
import { listTasks, type DateFilter } from './list-tasks';

// 10:00 del lunes 21 de diciembre de 2026 en Lima
const NOW = new Date('2026-12-21T15:00:00Z');
let tasks: InMemoryTaskRepository;
let clock: FixedClock;
let counter = 0;

function task(title: string, extra: Partial<Task> = {}): Task {
  counter += 1;
  return {
    ...newTask({
      id: `id-${String(counter).padStart(3, '0')}`,
      title,
      source: 'manual',
      position: counter,
      now: NOW,
    }),
    ...extra,
  };
}

const done = (title: string, completedAt: string, extra: Partial<Task> = {}) =>
  task(title, { status: 'done', completedAt: new Date(completedAt), ...extra });

beforeEach(() => {
  counter = 0;
  clock = new FixedClock(NOW, 'America/Lima');
  tasks = new InMemoryTaskRepository([
    task('Vencida', { dueDate: '2026-12-19' }),
    task('Hoy', { dueDate: '2026-12-21' }),
    task('Mañana', { dueDate: '2026-12-22' }),
    task('En 6 días', { dueDate: '2026-12-27' }),
    task('En 7 días', { dueDate: '2026-12-28' }),
    task('Sin fecha'),
    done('Hecha hoy sin fecha', '2026-12-21T14:00:00Z'),
    done('Hecha ayer por la noche', '2026-12-21T04:30:00Z', { dueDate: '2026-12-20' }),
    done('Hecha hace 10 días', '2026-12-11T15:00:00Z'),
    task('Proyecto', {
      source: 'proyectos',
      externalId: 'p1',
      dueDate: '2026-12-21',
      priority: 'high',
    }),
  ]);
});

const titles = async (date: DateFilter, extra = {}) => {
  const board = await listTasks({ tasks, clock }, { date, ...extra });
  return board.groups.flatMap((g) => g.tasks.map((t) => t.title)).sort();
};

describe('listar tareas por fecha', () => {
  it('Hoy: vencidas, las de hoy y las completadas hoy', async () => {
    expect(await titles({ kind: 'today' })).toEqual(
      ['Hecha hoy sin fecha', 'Hoy', 'Proyecto', 'Vencida'].sort(),
    );
  });

  it('Mañana, una fecha concreta y Próximos 7 días', async () => {
    expect(await titles({ kind: 'tomorrow' })).toEqual(['Mañana']);
    expect(await titles({ kind: 'date', date: '2026-12-28' })).toEqual(['En 7 días']);
    expect(await titles({ kind: 'upcoming' })).toEqual(
      ['En 6 días', 'Hoy', 'Mañana', 'Proyecto', 'Vencida'].sort(),
    );
  });

  it('Sin fecha y Todas limitan las completadas a 7 días salvo que se pidan todas', async () => {
    expect(await titles({ kind: 'none' })).toEqual(['Hecha hoy sin fecha', 'Sin fecha']);
    expect(await titles({ kind: 'none' }, { allCompleted: true })).toEqual(
      ['Hecha hace 10 días', 'Hecha hoy sin fecha', 'Sin fecha'].sort(),
    );
    const all = await listTasks({ tasks, clock }, { date: { kind: 'all' } });
    expect(all.completedLimited).toBe(true);
    expect(all.groups.flatMap((g) => g.tasks)).toHaveLength(9);
  });

  it('a las 23:30 en Lima, una tarea de hoy sigue en Hoy', async () => {
    clock.set('2026-12-22T04:30:00Z');
    const board = await listTasks({ tasks, clock }, { date: { kind: 'today' } });
    expect(board.today).toBe('2026-12-21');
    expect(board.groups.find((g) => g.kind === 'today')?.tasks.map((t) => t.title)).toContain(
      'Hoy',
    );
  });

  it('filtra por origen, prioridad, categoría y texto', async () => {
    expect(await titles({ kind: 'all' }, { source: 'proyectos' })).toEqual(['Proyecto']);
    expect(await titles({ kind: 'all' }, { priority: 'high' })).toEqual(['Proyecto']);
    expect(await titles({ kind: 'all' }, { search: 'MAÑ' })).toEqual(['Mañana']);
    expect(await titles({ kind: 'all' }, { categoryId: 'nada' })).toEqual([]);
  });
});

describe('agrupación del listado y columnas del kanban', () => {
  it('agrupa en orden y ordena por prioridad y posición', async () => {
    const board = await listTasks({ tasks, clock }, { date: { kind: 'all' } });
    expect(board.groups.map((g) => g.key)).toEqual([
      'overdue',
      'today',
      'tomorrow',
      '2026-12-27',
      '2026-12-28',
      'none',
      'done',
    ]);
    // Dentro de Hoy: alta primero
    expect(board.groups[1]!.tasks.map((t) => t.title)).toEqual(['Proyecto', 'Hoy']);
    expect(board.groups[0]!.tasks[0]!.overdue).toBe(true);
    expect(board.columns.todo.map((t) => t.title)[0]).toBe('Vencida');
    expect(board.columns.done).toHaveLength(2);
    expect(board.sources).toEqual([{ source: 'proyectos', groups: [] }]);
  });
});
