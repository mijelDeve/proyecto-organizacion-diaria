import { describe, expect, it } from 'vitest';
import { groupForList } from '../application/list-tasks';
import { toTaskView } from '../application/task-view';
import { newTask, type NewTask } from '../domain/task';
import { regroupTasks } from './regroup-tasks';

const today = '2026-12-21';
const now = new Date('2026-12-21T15:00:00Z');
const casa = { id: '11111111-1111-4111-8111-111111111111', name: 'Casa', color: 'green' };
const salud = { id: '22222222-2222-4222-8222-222222222222', name: 'Salud', color: 'red' };
const trabajo = { id: '33333333-3333-4333-8333-333333333333', name: 'Trabajo', color: 'blue' };

const task = (title: string, extra: Partial<NewTask> = {}) =>
  toTaskView(newTask({ id: title, title, source: 'manual', position: 0, now, ...extra }), today);

const groups = groupForList(
  [
    task('Sin nada'),
    task('Alta mañana', { priority: 'high', dueDate: '2026-12-22', categoryId: trabajo.id }),
    task('Alta vencida', { priority: 'high', dueDate: '2026-12-20', categoryId: casa.id }),
    task('Media hoy', { dueDate: today, categoryId: trabajo.id }),
    task('Categoría borrada', {
      priority: 'low',
      categoryId: '99999999-9999-4999-8999-999999999999',
    }),
    task('Hecha', { status: 'done', priority: 'high', categoryId: casa.id }),
  ],
  today,
);
const summary = (grouping: 'priority' | 'category') =>
  regroupTasks(groups, grouping, [casa, salud, trabajo]).map((group) => [
    group.kind === 'priority'
      ? group.priority
      : group.kind === 'category'
        ? (group.category?.name ?? null)
        : group.kind,
    group.tasks.map((t) => t.title),
  ]);

describe('reagrupar el listado', () => {
  it('por fecha deja los grupos como llegan', () => {
    expect(regroupTasks(groups, 'date', [])).toBe(groups);
  });

  it('por prioridad: de alta a baja, cada grupo por fecha y las completadas al final', () => {
    expect(summary('priority')).toEqual([
      ['high', ['Alta vencida', 'Alta mañana']],
      ['medium', ['Media hoy', 'Sin nada']],
      ['low', ['Categoría borrada']],
      ['done', ['Hecha']],
    ]);
  });

  it('por categoría: omite las vacías y deja «Sin categoría» después de todas', () => {
    expect(summary('category')).toEqual([
      ['Casa', ['Alta vencida']],
      ['Trabajo', ['Alta mañana', 'Media hoy']],
      [null, ['Sin nada', 'Categoría borrada']],
      ['done', ['Hecha']],
    ]);
  });
});
