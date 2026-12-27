import { describe, expect, it } from 'vitest';
import { editTask, isOverdue, newTask, planTask, taskDay } from './task';

const now = new Date('2026-12-21T15:00:00Z');
const later = new Date('2026-12-21T16:00:00Z');
const manual = newTask({
  id: 'm',
  source: 'manual',
  title: 'Manual',
  dueDate: '2026-12-22',
  position: 0,
  now,
});
const external = newTask({
  id: 'e',
  source: 'proyectos',
  externalId: 'x',
  title: 'De un proyecto',
  dueDate: '2026-12-22',
  position: 0,
  now,
});

describe('planificar', () => {
  it('una tarea manual cambia su propia fecha; una de otro servicio guarda el día aparte', () => {
    expect(planTask(manual, { day: '2026-12-24' }, later)).toMatchObject({
      dueDate: '2026-12-24',
      plannedDate: null,
      updatedAt: later,
    });
    const planned = planTask(external, { day: '2026-12-24' }, later);
    expect(planned).toMatchObject({ dueDate: '2026-12-22', plannedDate: '2026-12-24' });
    expect(taskDay(planned)).toBe('2026-12-24');
  });

  it('lo planeado sobrevive a los envíos del servicio', () => {
    const planned = planTask(external, { day: '2026-12-24', startTime: '09:30' }, later);
    const resent = editTask(planned, { title: 'Otro título', dueDate: '2026-12-23' }, later);
    expect(resent).toMatchObject({
      dueDate: '2026-12-23',
      plannedDate: '2026-12-24',
      startTime: '09:30',
      durationMinutes: 60,
    });
    expect(isOverdue(resent, '2026-12-24')).toBe(false);
    expect(isOverdue(resent, '2026-12-25')).toBe(true);
  });

  it('fijar una hora fija también el día', () => {
    const planned = planTask(external, { startTime: '09:30', durationMinutes: 45 }, later);
    expect(planned).toMatchObject({ plannedDate: '2026-12-22', durationMinutes: 45 });
  });

  it('quitar la hora la deja de todo el día; quitar el día quita todo', () => {
    const planned = planTask(external, { day: '2026-12-24', startTime: '09:30' }, later);
    expect(planTask(planned, { startTime: null }, later)).toMatchObject({
      plannedDate: '2026-12-24',
      startTime: null,
      durationMinutes: null,
    });
    expect(planTask(planned, { day: null }, later)).toMatchObject({
      dueDate: null,
      plannedDate: null,
      startTime: null,
      durationMinutes: null,
    });
  });

  it('rechaza hora sin día, duración sin hora y valores fuera de rango', () => {
    const undated = editTask(manual, { dueDate: null }, now);
    expect(() => planTask(undated, { startTime: '09:00' }, later)).toThrow('día');
    expect(() => planTask(manual, { durationMinutes: 30 }, later)).toThrow('sin hora');
    for (const startTime of ['24:00', '9:00', '09:60'])
      expect(() => planTask(manual, { startTime }, later)).toThrow('HH:MM');
    for (const durationMinutes of [14, 1441, 30.5])
      expect(() => planTask(manual, { startTime: '09:00', durationMinutes }, later)).toThrow('15');
  });

  it('cambiar la fecha en la interfaz sigue la misma regla y conserva la hora', () => {
    const planned = planTask(external, { startTime: '09:30' }, later);
    expect(editTask(planned, { day: '2026-12-28' }, later)).toMatchObject({
      dueDate: '2026-12-22',
      plannedDate: '2026-12-28',
      startTime: '09:30',
    });
    // Guardar el formulario sin tocar la fecha no la fija
    expect(editTask(external, { day: '2026-12-22' }, later).plannedDate).toBeNull();
  });
});
