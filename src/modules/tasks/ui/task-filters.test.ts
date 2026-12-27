import { describe, expect, it } from 'vitest';
import { defaultDueDate, filtersToQuery, parseTaskFilters } from './task-filters';

describe('filtros en la URL', () => {
  it('usa los valores predeterminados si faltan o son inválidos', () => {
    expect(parseTaskFilters({})).toEqual({
      view: 'list',
      grouping: 'date',
      date: { kind: 'today' },
      allCompleted: false,
    });
    expect(
      parseTaskFilters({
        vista: 'tabla',
        agrupar: 'color',
        fecha: '2026-02-30',
        prioridad: 'urgente',
        categoria: 'x',
        origen: 'NO VALE',
      }),
    ).toEqual({
      view: 'list',
      grouping: 'date',
      date: { kind: 'today' },
      allCompleted: false,
    });
  });

  it('lee y escribe todos los filtros', () => {
    const query =
      '?vista=kanban&agrupar=categoria&fecha=proximos-7-dias&categoria=11111111-1111-4111-8111-111111111111&prioridad=high&origen=proyectos&q=pan&completadas=todas';
    const filters = parseTaskFilters(new URLSearchParams(query));
    expect(filters).toEqual({
      view: 'kanban',
      grouping: 'category',
      date: { kind: 'upcoming' },
      categoryId: '11111111-1111-4111-8111-111111111111',
      priority: 'high',
      source: 'proyectos',
      q: 'pan',
      allCompleted: true,
    });
    expect(filtersToQuery(filters)).toBe(query);
    expect(parseTaskFilters({ fecha: '2026-12-25' }).date).toEqual({
      kind: 'date',
      date: '2026-12-25',
    });
    expect(filtersToQuery(parseTaskFilters({}))).toBe('');
  });

  it('lee el grupo de origen solo junto con un origen externo', () => {
    const filters = parseTaskFilters({ origen: 'proyectos', grupo: 'Rediseño web' });
    expect(filters).toMatchObject({ source: 'proyectos', sourceGroup: 'Rediseño web' });
    expect(filtersToQuery(filters)).toBe('?origen=proyectos&grupo=Redise%C3%B1o+web');
    expect(parseTaskFilters({ grupo: 'Rediseño web' }).sourceGroup).toBeUndefined();
    expect(parseTaskFilters({ origen: 'manual', grupo: 'x' }).sourceGroup).toBeUndefined();
  });

  it('elige la fecha predeterminada al crear', () => {
    const today = '2026-12-21';
    const tomorrow = '2026-12-22';
    expect(defaultDueDate({ kind: 'today' }, today, tomorrow)).toBe(today);
    expect(defaultDueDate({ kind: 'tomorrow' }, today, tomorrow)).toBe(tomorrow);
    expect(defaultDueDate({ kind: 'date', date: '2026-12-30' }, today, tomorrow)).toBe(
      '2026-12-30',
    );
    expect(defaultDueDate({ kind: 'upcoming' }, today, tomorrow)).toBe(today);
    expect(defaultDueDate({ kind: 'all' }, today, tomorrow)).toBe(today);
    expect(defaultDueDate({ kind: 'none' }, today, tomorrow)).toBeNull();
  });
});
