import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { listCategoriesHandler } from '@/modules/categories/infrastructure/http/category.handlers';
import { seedCategories } from '@/modules/categories/infrastructure/persistence/category.seed';
import { tasks } from '@/composition/container';
import { closeDatabase, database } from '@/shared/infrastructure/database';
import { resetDatabase } from '@/shared/infrastructure/testing/database';
import {
  createTaskHandler,
  deleteTaskHandler,
  getTaskHandler,
  listTasksHandler,
  patchTaskHandler,
} from './task.handlers';

const PROYECTOS = 'p'.repeat(64);
const COMPRAS = 'c'.repeat(64);
const BASE = 'http://localhost/api/v1';

function request(method: string, path: string, key?: string, body?: unknown) {
  return new Request(`${BASE}${path}`, {
    method,
    headers: {
      ...(key && { Authorization: `Bearer ${key}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function create(body: unknown, key = PROYECTOS) {
  const response = await createTaskHandler(request('POST', '/tasks', key, body));
  return { status: response.status, body: await response.json() };
}

beforeEach(() => resetDatabase());
afterAll(() => closeDatabase());

describe('API v1: autenticación', () => {
  it('sin clave válida responde 401 con la forma de error pública', async () => {
    for (const key of [undefined, 'otra-clave', `${PROYECTOS}x`]) {
      const response = await listTasksHandler(request('GET', '/tasks', key));
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: { code: 'unauthorized', message: expect.any(String) },
      });
    }
    expect((await listCategoriesHandler(request('GET', '/categories'))).status).toBe(401);
  });
});

describe('API v1: tareas', () => {
  it('crea con 201, es idempotente con 200 e ignora source del cuerpo', async () => {
    const body = {
      externalId: 'proyecto-12-tarea-45',
      externalUrl: 'https://proyectos.example.com/12/tareas/45',
      title: 'Preparar propuesta',
      priority: 'high',
      dueDate: '2027-01-15',
      source: 'manual',
    };
    const first = await create(body);
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({
      title: 'Preparar propuesta',
      source: 'proyectos',
      externalId: 'proyecto-12-tarea-45',
      status: 'todo',
      priority: 'high',
      dueDate: '2027-01-15',
    });
    expect(first.body.data).not.toHaveProperty('position');

    const again = await create({ ...body, title: 'Otro título' });
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual(first.body.data);
  });

  it('peticiones simultáneas con el mismo externalId dejan una sola tarea', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => create({ externalId: 'misma', title: 'A la vez' })),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 200)).toHaveLength(7);
    expect(new Set(results.map((r) => r.body.data.id)).size).toBe(1);
  });

  it('valida la entrada con errores 400 por campo', async () => {
    const missing = await create({ title: 'Sin externalId' });
    expect(missing.status).toBe(400);
    expect(missing.body.error).toMatchObject({
      code: 'invalid_request',
      fields: { externalId: expect.any(String) },
    });

    const domain = await create({ externalId: 'x', title: '   ' });
    expect(domain.status).toBe(400);
    expect(domain.body.error.fields).toHaveProperty('title');

    const badDate = await create({ externalId: 'x', title: 'A', dueDate: '2027-02-30' });
    expect(badDate.status).toBe(400);

    const badCategory = await create({
      externalId: 'x',
      title: 'A',
      categoryId: '11111111-1111-4111-8111-111111111111',
    });
    expect(badCategory.status).toBe(400);
    expect(badCategory.body.error.fields).toHaveProperty('categoryId');

    const notJson = await createTaskHandler(request('POST', '/tasks', PROYECTOS, '{no es json'));
    expect(notJson.status).toBe(400);
  });

  it('un servicio no ve ni modifica tareas ajenas (404)', async () => {
    const { body } = await create({ externalId: 'p-1', title: 'De proyectos' });
    const id = body.data.id;
    const manual = (await tasks.create({ title: 'Manual' })).task;

    for (const [targetId, key] of [
      [id, COMPRAS],
      [manual.id, PROYECTOS],
      ['no-es-un-uuid', PROYECTOS],
    ] as const) {
      expect(
        (await getTaskHandler(request('GET', `/tasks/${targetId}`, key), targetId)).status,
      ).toBe(404);
      expect(
        (
          await patchTaskHandler(
            request('PATCH', `/tasks/${targetId}`, key, { title: 'X' }),
            targetId,
          )
        ).status,
      ).toBe(404);
      expect(
        (await deleteTaskHandler(request('DELETE', `/tasks/${targetId}`, key), targetId)).status,
      ).toBe(404);
    }
    const listed = await (await listTasksHandler(request('GET', '/tasks', COMPRAS))).json();
    expect(listed.data).toEqual([]);
  });

  it('PATCH cambia solo lo enviado, null vacía y externalId no se modifica', async () => {
    const { body } = await create({
      externalId: 'p-2',
      title: 'Original',
      description: 'Notas',
      dueDate: '2027-01-10',
      externalUrl: 'https://x.example.com/2',
    });
    const id = body.data.id;
    const response = await patchTaskHandler(
      request('PATCH', `/tasks/${id}`, PROYECTOS, { dueDate: null, status: 'done' }),
      id,
    );
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data).toMatchObject({
      title: 'Original',
      description: 'Notas',
      dueDate: null,
      status: 'done',
    });
    expect(data.completedAt).not.toBeNull();

    const forbidden = await patchTaskHandler(
      request('PATCH', `/tasks/${id}`, PROYECTOS, { externalId: 'otro' }),
      id,
    );
    expect(forbidden.status).toBe(400);
    expect((await forbidden.json()).error.fields).toHaveProperty('externalId');
  });

  it('lista con filtros, updatedSince y paginación por cursor; las eliminadas responden 404', async () => {
    for (let i = 0; i < 5; i++) await create({ externalId: `t-${i}`, title: `T${i}` });
    await create({ externalId: 'otra', title: 'De compras' }, COMPRAS);

    const titles: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = `?limit=2${cursor ? `&cursor=${cursor}` : ''}`;
      const page = await (
        await listTasksHandler(request('GET', `/tasks${query}`, PROYECTOS))
      ).json();
      expect(page.data.length).toBeLessThanOrEqual(2);
      titles.push(...page.data.map((t: { title: string }) => t.title));
      cursor = page.nextCursor;
    } while (cursor);
    expect(titles.sort()).toEqual(['T0', 'T1', 'T2', 'T3', 'T4']);

    const one = await (
      await listTasksHandler(request('GET', '/tasks?externalId=t-3', PROYECTOS))
    ).json();
    expect(one.data.map((t: { title: string }) => t.title)).toEqual(['T3']);

    const since = new Date().toISOString();
    const target = one.data[0].id;
    await patchTaskHandler(
      request('PATCH', `/tasks/${target}`, PROYECTOS, { status: 'in_progress' }),
      target,
    );
    const changed = await (
      await listTasksHandler(
        request('GET', `/tasks?updatedSince=${encodeURIComponent(since)}`, PROYECTOS),
      )
    ).json();
    expect(changed.data.map((t: { title: string }) => t.title)).toEqual(['T3']);
    const inProgress = await (
      await listTasksHandler(request('GET', '/tasks?status=in_progress', PROYECTOS))
    ).json();
    expect(inProgress.data).toHaveLength(1);

    expect(
      (await deleteTaskHandler(request('DELETE', `/tasks/${target}`, PROYECTOS), target)).status,
    ).toBe(204);
    expect(
      (await getTaskHandler(request('GET', `/tasks/${target}`, PROYECTOS), target)).status,
    ).toBe(404);
    const after = await (
      await listTasksHandler(request('GET', '/tasks?externalId=t-3', PROYECTOS))
    ).json();
    expect(after.data).toEqual([]);

    const invalid = await listTasksHandler(request('GET', '/tasks?limit=500&status=x', PROYECTOS));
    expect(invalid.status).toBe(400);
    expect(Object.keys((await invalid.json()).error.fields).sort()).toEqual(['limit', 'status']);
  });

  it('las tareas creadas por la API aparecen en el listado de la interfaz con su origen', async () => {
    await create({ externalId: 'ui-1', title: 'Visible en la interfaz', dueDate: null });
    const board = await tasks.list({ date: { kind: 'all' } });
    expect(board.sources).toEqual([{ source: 'proyectos', groups: [] }]);
    const task = board.groups
      .flatMap((g) => g.tasks)
      .find((t) => t.title === 'Visible en la interfaz');
    expect(task).toMatchObject({ source: 'proyectos', status: 'todo' });
    expect(board.columns.todo.map((t) => t.title)).toContain('Visible en la interfaz');
  });
});

describe('API v1: grupo de origen', () => {
  it('guarda el proyecto como grupo, lo cambia con PATCH y se puede filtrar por él', async () => {
    const web = await create({ externalId: 'g-1', title: 'Maqueta', sourceGroup: 'Rediseño web' });
    expect(web.status).toBe(201);
    expect(web.body.data.sourceGroup).toBe('Rediseño web');
    await create({ externalId: 'g-2', title: 'Fotos', sourceGroup: 'Tienda' });
    await create({ externalId: 'g-3', title: 'Sin grupo' });

    const largo = await create({ externalId: 'g-4', title: 'x', sourceGroup: 'x'.repeat(81) });
    expect(largo.status).toBe(400);
    expect(largo.body.error.fields).toHaveProperty('sourceGroup');

    const renombrada = await patchTaskHandler(
      request('PATCH', `/tasks/${web.body.data.id}`, PROYECTOS, {
        sourceGroup: 'Rediseño del sitio',
      }),
      web.body.data.id,
    );
    expect((await renombrada.json()).data.sourceGroup).toBe('Rediseño del sitio');

    const board = await tasks.list({ date: { kind: 'all' } });
    expect(board.sources).toEqual([
      { source: 'proyectos', groups: ['Rediseño del sitio', 'Tienda'] },
    ]);
    const filtrado = await tasks.list({
      date: { kind: 'all' },
      source: 'proyectos',
      sourceGroup: 'Tienda',
    });
    expect(filtrado.groups.flatMap((g) => g.tasks).map((t) => t.title)).toEqual(['Fotos']);
  });
});

describe('API v1: categorías', () => {
  it('lista las categorías con su id', async () => {
    await seedCategories(database());
    const response = await listCategoriesHandler(request('GET', '/categories', COMPRAS));
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data.map((c: { name: string }) => c.name)).toEqual([
      'Casa',
      'Personal',
      'Salud',
      'Trabajo',
    ]);
    expect(data[0]).toEqual({ id: expect.any(String), name: 'Casa', color: 'green' });
  });
});
