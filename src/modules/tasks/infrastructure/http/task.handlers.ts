import 'server-only';
import { tasks } from '@/composition/container';
import {
  ApiError,
  authenticate,
  handle,
  json,
  readJson,
  validationError,
} from '@/shared/infrastructure/http-api';
import {
  createTaskBody,
  decodeCursor,
  encodeCursor,
  listTasksQuery,
  patchTaskBody,
  toTaskDto,
} from './task.dto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id mal formado responde igual que uno inexistente. */
function taskId(id: string): string {
  if (!UUID.test(id)) throw new ApiError('not_found', 'La tarea no existe o fue eliminada.');
  return id.toLowerCase();
}

/** POST /api/v1/tasks — idempotente por `externalId`: 201 si la crea, 200 si ya existía. */
export function createTaskHandler(request: Request) {
  return handle(async () => {
    const source = authenticate(request);
    const parsed = createTaskBody.safeParse(await readJson(request));
    if (!parsed.success) throw validationError(parsed.error);
    const { task, created } = await tasks.create(parsed.data, source);
    return json({ data: toTaskDto(task) }, created ? 201 : 200);
  });
}

/** GET /api/v1/tasks?externalId=&status=&updatedSince=&cursor=&limit= */
export function listTasksHandler(request: Request) {
  return handle(async () => {
    const source = authenticate(request);
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = listTasksQuery.safeParse(params);
    if (!parsed.success) throw validationError(parsed.error);
    const { cursor, updatedSince, ...filters } = parsed.data;
    const after = cursor ? decodeCursor(cursor) : undefined;
    if (after === null)
      throw new ApiError('invalid_request', 'La petición no es válida.', {
        cursor: 'Cursor no válido.',
      });

    const page = await tasks.listForSource({
      ...filters,
      source,
      updatedSince: updatedSince ? new Date(updatedSince) : undefined,
      after,
    });
    return json({
      data: page.items.map(toTaskDto),
      nextCursor: page.next ? encodeCursor(page.next) : null,
    });
  });
}

/** GET /api/v1/tasks/{id} */
export function getTaskHandler(request: Request, id: string) {
  return handle(async () => {
    const source = authenticate(request);
    return json({ data: toTaskDto(await tasks.get(taskId(id), { source })) });
  });
}

/** PATCH /api/v1/tasks/{id} — solo los campos enviados. */
export function patchTaskHandler(request: Request, id: string) {
  return handle(async () => {
    const source = authenticate(request);
    const parsed = patchTaskBody.safeParse(await readJson(request));
    if (!parsed.success) throw validationError(parsed.error);
    const { externalId: _ignored, ...changes } = parsed.data;
    const task = await tasks.update({ id: taskId(id), changes }, { source });
    return json({ data: toTaskDto(task) });
  });
}

/** DELETE /api/v1/tasks/{id} */
export function deleteTaskHandler(request: Request, id: string) {
  return handle(async () => {
    const source = authenticate(request);
    await tasks.delete(taskId(id), { source });
    return new Response(null, { status: 204 });
  });
}
