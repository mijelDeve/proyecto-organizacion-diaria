import 'server-only';
import { z } from 'zod';
import { tasks } from '@/composition/container';
import { isCalendarDate } from '@/shared/domain/calendar-date';
import {
  ApiError,
  authenticateCalendar,
  handle,
  json,
  readJson,
  validationError,
} from '@/shared/infrastructure/http-api';
import { taskIdOf } from '../../application/calendar-event';

const day = z.string().refine(isCalendarDate, 'Debe tener el formato AAAA-MM-DD.');

/** El cursor es el `id` de la última tarea de la página anterior. */
const eventsQuery = z.union([
  z.object({ sinFecha: z.literal('true'), cursor: z.uuid().optional() }),
  z
    .object({
      sinFecha: z.undefined().optional(),
      desde: day,
      hasta: day,
      cursor: z.uuid().optional(),
    })
    .refine((q) => q.desde <= q.hasta, { path: ['hasta'], message: 'Es anterior a desde.' }),
]);

const planBody = z.object({
  dia: day.nullable().optional(),
  horaInicio: z.string().max(5).nullable().optional(),
  duracionMinutos: z.number().optional(),
  completada: z.boolean().optional(),
  modificadoEn: z.iso.datetime({ offset: true, message: 'Debe ser una fecha y hora ISO 8601.' }),
});

/** GET /api/v1/eventos?desde&hasta&cursor, o ?sinFecha=true&cursor */
export function listEventsHandler(request: Request) {
  return handle(async () => {
    authenticateCalendar(request);
    const parsed = eventsQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success)
      throw new ApiError(
        'invalid_request',
        'Envía desde y hasta (AAAA-MM-DD, en orden) o sinFecha=true.',
      );
    const query = parsed.data;
    const page = await tasks.listForCalendar({
      days: query.sinFecha ? 'none' : { from: query.desde, to: query.hasta },
      afterId: query.cursor,
    });
    return json({ eventos: page.events, siguienteCursor: page.nextId });
  });
}

/** PATCH /api/v1/tareas/{id}/planificacion — 409 con la versión actual si cambió entretanto. */
export function planTaskHandler(request: Request, eventId: string) {
  return handle(async () => {
    authenticateCalendar(request);
    const id = z.uuid().safeParse(taskIdOf(eventId));
    if (!id.success) throw new ApiError('not_found', 'La tarea no existe o fue eliminada.');
    const parsed = planBody.safeParse(await readJson(request));
    if (!parsed.success) throw validationError(parsed.error);
    const { dia, horaInicio, duracionMinutos, completada, modificadoEn } = parsed.data;

    const { saved, event } = await tasks.planFromCalendar({
      id: id.data.toLowerCase(),
      plan: { day: dia, startTime: horaInicio, durationMinutes: duracionMinutos },
      completed: completada,
      knownVersion: new Date(modificadoEn),
    });
    if (saved) return json({ evento: event });
    return json(
      {
        error: { code: 'conflict', message: 'La tarea cambió en Mis Tareas.' },
        evento: event,
      },
      409,
    );
  });
}
