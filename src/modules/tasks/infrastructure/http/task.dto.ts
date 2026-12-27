import { z } from 'zod';
import type { TaskView } from '../../application/task-view';
import { TASK_KINDS, type TaskKind } from '../../domain/task';
import { TASK_PRIORITIES } from '../../domain/task-priority';
import { TASK_STATUSES } from '../../domain/task-status';

/**
 * Contrato público de la API v1. Está separado de la entidad: el esquema interno puede cambiar
 * sin romper a los servicios. Un cambio incompatible exige /api/v2.
 */
export type TaskDto = {
  id: string;
  title: string;
  description: string | null;
  status: (typeof TASK_STATUSES)[number];
  priority: (typeof TASK_PRIORITIES)[number];
  dueDate: string | null;
  categoryId: string | null;
  completedAt: string | null;
  source: string;
  externalId: string | null;
  externalUrl: string | null;
  /** Grupo dentro del origen, por ejemplo el nombre del proyecto. */
  sourceGroup: string | null;
  sourceGroupId: string | null;
  sourceGroupColor: string | null;
  kind: TaskKind;
  createdAt: string;
  updatedAt: string;
};

export function toTaskDto(task: TaskView): TaskDto {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    categoryId: task.categoryId,
    completedAt: task.completedAt,
    source: task.source,
    externalId: task.externalId,
    externalUrl: task.externalUrl,
    sourceGroup: task.sourceGroup,
    sourceGroupId: task.sourceGroupId,
    sourceGroupColor: task.sourceGroupColor,
    kind: task.kind,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

// La forma se valida aquí; las reglas (longitudes, fechas reales, URLs…) las aplica el dominio.
const text = (max: number) =>
  z.string({ message: 'Debe ser un texto.' }).max(max, `Máximo ${max} caracteres.`);
const uuid = z.uuid({ message: 'Debe ser un UUID.' });
const status = z.enum(TASK_STATUSES, { message: `Debe ser ${TASK_STATUSES.join(', ')}.` });
const priority = z.enum(TASK_PRIORITIES, { message: `Debe ser ${TASK_PRIORITIES.join(', ')}.` });
const kind = z.enum(TASK_KINDS, { message: `Debe ser ${TASK_KINDS.join(' o ')}.` });
const dueDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Debe tener el formato AAAA-MM-DD.');

/** `source` se deduce de la clave: si llega en el cuerpo se ignora (Zod descarta las claves desconocidas). */
export const createTaskBody = z.object({
  title: text(1000),
  externalId: text(1000),
  externalUrl: text(5000).nullable().optional(),
  sourceGroup: text(1000).nullable().optional(),
  sourceGroupId: text(1000).nullable().optional(),
  sourceGroupColor: text(20).nullable().optional(),
  kind: kind.optional(),
  description: text(5000).nullable().optional(),
  priority: priority.optional(),
  status: status.optional(),
  dueDate: dueDate.nullable().optional(),
  categoryId: uuid.nullable().optional(),
});

/** Solo los campos enviados cambian; `null` vacía un campo opcional. `externalId` no se puede modificar. */
export const patchTaskBody = z
  .object({
    title: text(1000).optional(),
    externalUrl: text(5000).nullable().optional(),
    sourceGroup: text(1000).nullable().optional(),
    sourceGroupId: text(1000).nullable().optional(),
    sourceGroupColor: text(20).nullable().optional(),
    kind: kind.optional(),
    description: text(5000).nullable().optional(),
    priority: priority.optional(),
    status: status.optional(),
    dueDate: dueDate.nullable().optional(),
    categoryId: uuid.nullable().optional(),
    externalId: z.never({ message: 'externalId no se puede modificar.' }).optional(),
  })
  .strip();

const instant = z.iso.datetime({ offset: true, message: 'Debe ser una fecha y hora ISO 8601.' });

export const listTasksQuery = z.object({
  externalId: text(200).optional(),
  status: status.optional(),
  updatedSince: instant.optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce
    .number()
    .int('Debe ser un entero.')
    .min(1, 'Mínimo 1.')
    .max(100, 'Máximo 100.')
    .optional(),
});

/** Cursor opaco: base64url de `updatedAt|id` de la última tarea de la página anterior. */
export function encodeCursor(next: { updatedAt: string; id: string }): string {
  return Buffer.from(`${next.updatedAt}|${next.id}`).toString('base64url');
}

export function decodeCursor(cursor: string): { updatedAt: Date; id: string } | null {
  const [updatedAt, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const date = updatedAt ? new Date(updatedAt) : null;
  if (!date || Number.isNaN(date.getTime()) || !id || !uuid.safeParse(id).success) return null;
  return { updatedAt: date, id };
}
