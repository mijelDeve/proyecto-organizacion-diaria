import { isCalendarDate, type CalendarDate } from '@/shared/domain/calendar-date';
import { isUuid } from '@/shared/domain/id-generator';
import { TaskValidationError } from './task-errors';
import { DEFAULT_PRIORITY, isTaskPriority, type TaskPriority } from './task-priority';
import { MANUAL_SOURCE, SOURCE_PATTERN } from './task-source';
import { isTaskStatus, type TaskStatus } from './task-status';

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 2000;
export const EXTERNAL_ID_MAX = 200;
export const EXTERNAL_URL_MAX = 2000;
export const SOURCE_GROUP_MAX = 80;
export const SUBTASK_TITLE_MAX = 200;
export const SUBTASKS_MAX = 50;

/** Paso de una tarea. Vive dentro de ella: no tiene fecha, prioridad ni estado propios. */
export type Subtask = Readonly<{ title: string; done: boolean }>;

export type Task = Readonly<{
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: CalendarDate | null;
  categoryId: string | null;
  /** Orden dentro de la columna del kanban: menor = más arriba. */
  position: number;
  completedAt: Date | null;
  /** `manual` o el nombre del servicio de origen. No cambia nunca. */
  source: string;
  externalId: string | null;
  externalUrl: string | null;
  /** Grupo dentro del origen, por ejemplo el proyecto. Solo en tareas de otro servicio. */
  sourceGroup: string | null;
  /** En el orden en que se muestran. */
  subtasks: readonly Subtask[];
  createdAt: Date;
  updatedAt: Date;
}>;

/** Campos que se pueden editar después de crear la tarea (sin estado ni origen). */
export type TaskChanges = Partial<{
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: CalendarDate | null;
  categoryId: string | null;
  externalUrl: string | null;
  sourceGroup: string | null;
  /** Reemplaza la lista completa. */
  subtasks: readonly Subtask[];
}>;

export type NewTask = TaskChanges & {
  id: string;
  title: string;
  status?: TaskStatus;
  source: string;
  externalId?: string | null;
  position: number;
  now: Date;
};

// --- Validación de cada campo -------------------------------------------------

function title(value: string): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) throw new TaskValidationError('Escribe un título.', 'title');
  if (normalized.length > TITLE_MAX) {
    throw new TaskValidationError(`El título admite hasta ${TITLE_MAX} caracteres.`, 'title');
  }
  return normalized;
}

function description(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? '';
  if (normalized.length > DESCRIPTION_MAX) {
    throw new TaskValidationError(
      `La descripción admite hasta ${DESCRIPTION_MAX} caracteres.`,
      'description',
    );
  }
  return normalized.length > 0 ? normalized : null;
}

function priority(value: string | undefined): TaskPriority {
  if (value === undefined) return DEFAULT_PRIORITY;
  if (!isTaskPriority(value)) throw new TaskValidationError('Prioridad no válida.', 'priority');
  return value;
}

function status(value: string | undefined): TaskStatus {
  if (value === undefined) return 'todo';
  if (!isTaskStatus(value)) throw new TaskValidationError('Estado no válido.', 'status');
  return value;
}

function dueDate(value: string | null | undefined): CalendarDate | null {
  if (value === null || value === undefined) return null;
  if (!isCalendarDate(value)) {
    throw new TaskValidationError('La fecha debe tener el formato AAAA-MM-DD.', 'dueDate');
  }
  return value;
}

function categoryId(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (!isUuid(value)) throw new TaskValidationError('Categoría no válida.', 'categoryId');
  return value.toLowerCase();
}

function externalUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new TaskValidationError('El enlace no es una URL válida.', 'externalUrl');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TaskValidationError('El enlace debe empezar por http o https.', 'externalUrl');
  }
  if (trimmed.length > EXTERNAL_URL_MAX) {
    throw new TaskValidationError('El enlace es demasiado largo.', 'externalUrl');
  }
  return url.toString();
}

function sourceGroup(value: string | null | undefined, source: string): string | null {
  const normalized = value?.replace(/\s+/g, ' ').trim() ?? '';
  if (normalized.length === 0) return null;
  if (source === MANUAL_SOURCE) {
    throw new TaskValidationError('Una tarea manual no tiene grupo de origen.', 'sourceGroup');
  }
  if (normalized.length > SOURCE_GROUP_MAX) {
    throw new TaskValidationError(
      `El grupo de origen admite hasta ${SOURCE_GROUP_MAX} caracteres.`,
      'sourceGroup',
    );
  }
  return normalized;
}

function subtasks(value: readonly Subtask[] | undefined): Subtask[] {
  const items = value ?? [];
  if (items.length > SUBTASKS_MAX) {
    throw new TaskValidationError(`Una tarea admite hasta ${SUBTASKS_MAX} subtareas.`, 'subtasks');
  }
  return items.map((item) => {
    const normalized = item.title.replace(/\s+/g, ' ').trim();
    if (normalized.length === 0) {
      throw new TaskValidationError('Escribe el título de la subtarea.', 'subtasks');
    }
    if (normalized.length > SUBTASK_TITLE_MAX) {
      throw new TaskValidationError(
        `El título de la subtarea admite hasta ${SUBTASK_TITLE_MAX} caracteres.`,
        'subtasks',
      );
    }
    return { title: normalized, done: item.done };
  });
}

function origin(source: string, externalId: string | null | undefined) {
  const id = externalId?.trim() ?? '';
  if (source === MANUAL_SOURCE) {
    if (id.length > 0) {
      throw new TaskValidationError('Una tarea manual no tiene externalId.', 'externalId');
    }
    return { source, externalId: null };
  }
  if (!SOURCE_PATTERN.test(source)) throw new TaskValidationError('Origen no válido.', 'source');
  if (id.length === 0) {
    throw new TaskValidationError('externalId es obligatorio.', 'externalId');
  }
  if (id.length > EXTERNAL_ID_MAX) {
    throw new TaskValidationError(
      `externalId admite hasta ${EXTERNAL_ID_MAX} caracteres.`,
      'externalId',
    );
  }
  return { source, externalId: id };
}

// --- Reglas de la entidad -----------------------------------------------------

export function newTask(input: NewTask): Task {
  const initialStatus = status(input.status);
  return {
    id: input.id,
    title: title(input.title),
    description: description(input.description),
    status: initialStatus,
    priority: priority(input.priority),
    dueDate: dueDate(input.dueDate),
    categoryId: categoryId(input.categoryId),
    position: input.position,
    completedAt: initialStatus === 'done' ? input.now : null,
    ...origin(input.source, input.externalId),
    externalUrl: externalUrl(input.externalUrl),
    sourceGroup: sourceGroup(input.sourceGroup, input.source),
    subtasks: subtasks(input.subtasks),
    createdAt: input.now,
    updatedAt: input.now,
  };
}

/** Aplica solo los campos presentes en `changes`. `null` vacía un campo opcional. */
export function editTask(task: Task, changes: TaskChanges, now: Date): Task {
  return {
    ...task,
    ...(changes.title !== undefined && { title: title(changes.title) }),
    ...(changes.description !== undefined && { description: description(changes.description) }),
    ...(changes.priority !== undefined && { priority: priority(changes.priority) }),
    ...(changes.dueDate !== undefined && { dueDate: dueDate(changes.dueDate) }),
    ...(changes.categoryId !== undefined && { categoryId: categoryId(changes.categoryId) }),
    ...(changes.externalUrl !== undefined && { externalUrl: externalUrl(changes.externalUrl) }),
    ...(changes.sourceGroup !== undefined && {
      sourceGroup: sourceGroup(changes.sourceGroup, task.source),
    }),
    ...(changes.subtasks !== undefined && { subtasks: subtasks(changes.subtasks) }),
    updatedAt: now,
  };
}

/**
 * Coloca la tarea en `nextStatus` y `position`. Al pasar a `done` se asigna `completedAt`;
 * al salir de `done` vuelve a `null`.
 */
export function placeTask(task: Task, nextStatus: string, position: number, now: Date): Task {
  const target = status(nextStatus);
  const completedAt = target !== 'done' ? null : task.status === 'done' ? task.completedAt : now;
  return { ...task, status: target, position, completedAt, updatedAt: now };
}

/** Vencida: tiene fecha anterior a hoy y no está hecha. */
export function isOverdue(task: Pick<Task, 'dueDate' | 'status'>, today: CalendarDate): boolean {
  return task.dueDate !== null && task.dueDate < today && task.status !== 'done';
}
