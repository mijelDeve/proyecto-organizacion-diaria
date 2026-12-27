import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { listCategoriesHandler } from '@/modules/categories/infrastructure/http/category.handlers';
import { tasks } from '@/composition/container';
import { CALENDAR_PAGE_SIZE } from '../../application/list-calendar-events';
import type { CalendarEvent } from '../../application/calendar-event';
import { closeDatabase } from '@/shared/infrastructure/database';
import { resetDatabase } from '@/shared/infrastructure/testing/database';
import { listEventsHandler, planTaskHandler } from './calendar.handlers';
import { createTaskHandler, listTasksHandler, patchTaskHandler } from './task.handlers';

const CALENDARIO = 'k'.repeat(64);
const PROYECTOS = 'p'.repeat(64);
const request = (method: string, path: string, key: string, body?: unknown) =>
  new Request(`http://localhost/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function events(query: string, key = CALENDARIO) {
  const response = await listEventsHandler(request('GET', `/eventos?${query}`, key));
  return { status: response.status, body: await response.json() };
}
async function plan(id: string, body: unknown, key = CALENDARIO) {
  const response = await planTaskHandler(request('PATCH', '/tareas/x', key, body), id);
  return { status: response.status, body: await response.json() };
}
const fromProject = async (body: object) => {
  const response = await createTaskHandler(request('POST', '/tasks', PROYECTOS, body));
  return (await response.json()).data as { id: string };
};
const january = 'desde=2027-01-01&hasta=2027-01-31';

beforeEach(() => resetDatabase());
afterAll(() => closeDatabase());

describe('API del calendario', () => {
  it('su clave no sirve en las demás rutas, ni las demás claves en las suyas', async () => {
    expect((await events(january, PROYECTOS)).status).toBe(401);
    expect((await plan('tarea-x', {}, PROYECTOS)).status).toBe(401);
    expect((await listTasksHandler(request('GET', '/tasks', CALENDARIO))).status).toBe(401);
    expect(
      (await createTaskHandler(request('POST', '/tasks', CALENDARIO, { title: 'x' }))).status,
    ).toBe(401);
    expect((await listCategoriesHandler(request('GET', '/categories', CALENDARIO))).status).toBe(
      401,
    );
  });

  it('entrega las tareas de todos los orígenes en su rango, sin hitos', async () => {
    const own = await tasks.create({ title: 'Propia', dueDate: '2027-01-31' });
    await tasks.create({ title: 'Febrero', dueDate: '2027-02-01' });
    await tasks.create({ title: 'Sin día' });
    await fromProject({
      externalId: 'a',
      title: 'De un proyecto',
      dueDate: '2027-01-01',
      sourceGroup: 'Web Cliente X',
      sourceGroupId: 'p-12',
      sourceGroupColor: '#3B6E8F',
    });
    await fromProject({ externalId: 'b', title: 'Hito', kind: 'milestone', dueDate: '2027-01-15' });

    const { status, body } = await events(january);
    expect(status).toBe(200);
    expect(body.siguienteCursor).toBeNull();
    const byTitle = new Map((body.eventos as CalendarEvent[]).map((e) => [e.titulo, e]));
    expect([...byTitle.keys()].sort()).toEqual(['De un proyecto', 'Propia']);
    expect(byTitle.get('Propia')).toEqual({
      id: `tarea-${own.task.id}`,
      origen: 'mis-tareas',
      tipo: 'tarea',
      titulo: 'Propia',
      todoElDia: true,
      inicio: '2027-01-31',
      fin: '2027-01-31',
      zonaHoraria: 'America/Lima',
      estado: 'por_hacer',
      enlace: `/?tarea=${own.task.id}`,
      modificadoEn: own.task.updatedAt,
    });
    expect(byTitle.get('De un proyecto')).toMatchObject({
      proyecto: { id: 'p-12', nombre: 'Web Cliente X', color: '#3b6e8f' },
      fechaLimite: '2027-01-01',
    });

    const undated = await events('sinFecha=true');
    expect(undated.body.eventos).toMatchObject([{ titulo: 'Sin día', inicio: null, fin: null }]);
  });

  it('pagina sin repetir ni omitir', async () => {
    for (let i = 0; i < CALENDAR_PAGE_SIZE + 5; i++)
      await tasks.create({ title: `T${i}`, dueDate: '2027-01-10' });
    const first = await events(january);
    const second = await events(`${january}&cursor=${first.body.siguienteCursor}`);
    expect(first.body.eventos).toHaveLength(CALENDAR_PAGE_SIZE);
    expect(second.body.siguienteCursor).toBeNull();
    const ids = [...first.body.eventos, ...second.body.eventos].map((e: CalendarEvent) => e.id);
    expect(new Set(ids).size).toBe(CALENDAR_PAGE_SIZE + 5);
  });

  it('rechaza rangos y cursores inválidos', async () => {
    for (const query of [
      '',
      'desde=2027-01-01',
      'desde=2027-02-01&hasta=2027-01-01',
      'desde=2027-02-30&hasta=2027-03-01',
      `${january}&cursor=x`,
    ])
      expect((await events(query)).status, query).toBe(400);
  });

  it('planifica con hora en UTC y aparece también al pasar la medianoche', async () => {
    const { task } = await tasks.create({ title: 'Tarde', dueDate: '2027-01-14' });
    const { status, body } = await plan(`tarea-${task.id}`, {
      dia: '2027-01-31',
      horaInicio: '23:00',
      duracionMinutos: 120,
      modificadoEn: task.updatedAt,
    });
    expect(status).toBe(200);
    expect(body.evento).toMatchObject({
      todoElDia: false,
      inicio: '2027-02-01T04:00:00.000Z',
      fin: '2027-02-01T06:00:00.000Z',
    });
    const february = await events('desde=2027-02-01&hasta=2027-02-28');
    expect(february.body.eventos).toHaveLength(1);
    expect((await events('desde=2027-02-02&hasta=2027-02-28')).body.eventos).toHaveLength(0);
  });

  it('lo planeado sobrevive a una actualización de Proyectos y sale en las vistas de su día', async () => {
    const created = await fromProject({ externalId: 'a', title: 'A', dueDate: '2027-01-20' });
    const task = await tasks.get(created.id);
    await plan(`tarea-${task.id}`, { dia: '2027-01-12', modificadoEn: task.updatedAt });
    const patched = await patchTaskHandler(
      request('PATCH', '/tasks/x', PROYECTOS, { title: 'B', dueDate: '2027-01-21' }),
      task.id,
    );
    // El servicio sigue viendo su propia fecha
    expect((await patched.json()).data).toMatchObject({ title: 'B', dueDate: '2027-01-21' });
    expect((await events(january)).body.eventos).toMatchObject([
      { titulo: 'B', inicio: '2027-01-12', fechaLimite: '2027-01-21' },
    ]);
    const board = await tasks.list({ date: { kind: 'date', date: '2027-01-12' } });
    expect(board.columns.todo.map((t) => t.title)).toEqual(['B']);
  });

  it('si cambió entretanto responde 409 con lo actual y no sobrescribe', async () => {
    const { task } = await tasks.create({ title: 'A', dueDate: '2027-01-14' });
    const known = task.updatedAt;
    const attempts = await Promise.all(
      ['2027-01-15', '2027-01-16', '2027-01-17'].map((dia) =>
        plan(`tarea-${task.id}`, { dia, modificadoEn: known }),
      ),
    );
    const winners = attempts.filter((a) => a.status === 200);
    expect(winners).toHaveLength(1);
    const current = winners[0]!.body.evento;
    for (const loser of attempts.filter((a) => a.status !== 200)) {
      expect(loser.status).toBe(409);
      expect(loser.body.error.code).toBe('conflict');
      expect(loser.body.evento).toEqual(current);
    }
  });

  it('completa y reabre; solo reabrir una hecha cambia el estado', async () => {
    const { task } = await tasks.create({
      title: 'A',
      dueDate: '2027-01-14',
      status: 'in_progress',
    });
    const id = `tarea-${task.id}`;
    const same = await plan(id, { completada: false, modificadoEn: task.updatedAt });
    expect(same.body.evento.estado).toBe('en_progreso');
    const done = await plan(id, { completada: true, modificadoEn: same.body.evento.modificadoEn });
    expect(done.body.evento.estado).toBe('hecha');
    const open = await plan(id, { completada: false, modificadoEn: done.body.evento.modificadoEn });
    expect(open.body.evento.estado).toBe('por_hacer');
  });

  it('404 si no existe y 400 si los datos no valen', async () => {
    const { task } = await tasks.create({ title: 'A' });
    const body = { modificadoEn: task.updatedAt };
    expect((await plan('tarea-00000000-0000-4000-8000-000000000000', body)).status).toBe(404);
    expect((await plan(task.id, body)).status).toBe(404);
    const noDay = await plan(`tarea-${task.id}`, { ...body, horaInicio: '09:00' });
    expect(noDay).toMatchObject({ status: 400, body: { error: { fields: {} } } });
    expect((await plan(`tarea-${task.id}`, { dia: '2027-01-14' })).status).toBe(400);
  });
});
