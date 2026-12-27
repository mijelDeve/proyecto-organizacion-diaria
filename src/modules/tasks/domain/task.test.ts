import { describe, expect, it } from 'vitest';
import { editTask, isOverdue, newTask, placeTask } from './task';
import { TaskValidationError } from './task-errors';

const now = new Date('2026-12-21T15:00:00Z');
const base = { id: 't1', source: 'manual', position: 0, now };

describe('Tarea', () => {
  it('se crea solo con el título y valores por defecto', () => {
    const task = newTask({ ...base, title: '  Comprar   pan  ' });
    expect(task).toMatchObject({
      title: 'Comprar pan',
      description: null,
      status: 'todo',
      priority: 'medium',
      dueDate: null,
      categoryId: null,
      completedAt: null,
      source: 'manual',
      externalId: null,
      externalUrl: null,
    });
  });

  it('valida título, descripción, fecha y enlace', () => {
    expect(() => newTask({ ...base, title: '   ' })).toThrow(TaskValidationError);
    expect(() => newTask({ ...base, title: 'x'.repeat(201) })).toThrow('200');
    expect(newTask({ ...base, title: 'x'.repeat(200) }).title).toHaveLength(200);
    expect(() => newTask({ ...base, title: 'a', description: 'x'.repeat(2001) })).toThrow();
    expect(newTask({ ...base, title: 'a', description: '   ' }).description).toBeNull();
    expect(() => newTask({ ...base, title: 'a', dueDate: '2026-02-30' })).toThrow('AAAA-MM-DD');
    expect(() => newTask({ ...base, title: 'a', externalUrl: 'javascript:alert(1)' })).toThrow();
    expect(newTask({ ...base, title: 'a', externalUrl: 'https://x.dev/1' }).externalUrl).toBe(
      'https://x.dev/1',
    );
  });

  it('exige externalId salvo en las manuales', () => {
    expect(() => newTask({ ...base, title: 'a', externalId: 'x' })).toThrow('manual');
    expect(() => newTask({ ...base, title: 'a', source: 'proyectos' })).toThrow('externalId');
    expect(() => newTask({ ...base, title: 'a', source: 'Proyectos', externalId: 'x' })).toThrow();
    const task = newTask({ ...base, title: 'a', source: 'proyectos', externalId: ' p-1 ' });
    expect(task.externalId).toBe('p-1');
  });

  it('valida las subtareas y al editar reemplaza la lista solo si se envía', () => {
    const task = newTask({
      ...base,
      title: 'a',
      subtasks: [{ title: '  Uno   dos ', done: true }],
    });
    expect(newTask({ ...base, title: 'a' }).subtasks).toEqual([]);
    expect(task.subtasks).toEqual([{ title: 'Uno dos', done: true }]);
    expect(editTask(task, { title: 'b' }, now).subtasks).toEqual(task.subtasks);
    expect(editTask(task, { subtasks: [] }, now).subtasks).toEqual([]);

    const withSubtasks = (titles: string[]) => () =>
      newTask({ ...base, title: 'a', subtasks: titles.map((t) => ({ title: t, done: false })) });
    expect(withSubtasks([' '])).toThrow(TaskValidationError);
    expect(withSubtasks(['x'.repeat(201)])).toThrow('200');
    expect(withSubtasks(Array(51).fill('x'))).toThrow('50');
  });

  it('el grupo de origen solo existe en tareas de otro servicio', () => {
    const externa = { ...base, title: 'a', source: 'proyectos', externalId: 'p-1' };
    expect(newTask({ ...externa, sourceGroup: '  Rediseño   web ' }).sourceGroup).toBe(
      'Rediseño web',
    );
    expect(newTask({ ...externa, sourceGroup: '   ' }).sourceGroup).toBeNull();
    expect(() => newTask({ ...externa, sourceGroup: 'x'.repeat(81) })).toThrow('80');
    expect(() => newTask({ ...base, title: 'a', sourceGroup: 'Web' })).toThrow('manual');
    const renombrada = editTask(
      newTask({ ...externa, sourceGroup: 'Web' }),
      { sourceGroup: 'Tienda' },
      now,
    );
    expect(renombrada.sourceGroup).toBe('Tienda');
  });

  it('asigna completedAt al pasar a hecho y lo quita al salir', () => {
    const task = newTask({ ...base, title: 'a' });
    const later = new Date('2026-12-21T16:00:00Z');
    const done = placeTask(task, 'done', 5, later);
    expect(done.completedAt).toEqual(later);
    // Moverla dentro de «Hecho» conserva la fecha de completado
    expect(placeTask(done, 'done', 9, new Date('2026-12-22T00:00:00Z')).completedAt).toEqual(later);
    expect(placeTask(done, 'in_progress', 1, later).completedAt).toBeNull();
    expect(newTask({ ...base, title: 'a', status: 'done' }).completedAt).toEqual(now);
  });

  it('edita solo los campos presentes y null vacía los opcionales', () => {
    const task = newTask({ ...base, title: 'a', description: 'b', dueDate: '2026-12-24' });
    const edited = editTask(task, { dueDate: null }, now);
    expect(edited.dueDate).toBeNull();
    expect(edited.description).toBe('b');
    expect(edited.title).toBe('a');
  });

  it('está vencida si su fecha es anterior a hoy y no está hecha', () => {
    const task = newTask({ ...base, title: 'a', dueDate: '2026-12-20' });
    expect(isOverdue(task, '2026-12-21')).toBe(true);
    expect(isOverdue(task, '2026-12-20')).toBe(false);
    expect(isOverdue(placeTask(task, 'done', 0, now), '2026-12-21')).toBe(false);
  });
});
