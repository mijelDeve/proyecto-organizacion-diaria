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

/** `milestone` es un hito de otro servicio: se ve igual, pero el calendario no lo recibe desde aquí. */
export const TASK_KINDS = ['task', 'milestone'] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const DURATION_MIN = 15;
export const DURATION_MAX = 1440;
const DEFAULT_DURATION = 60;

export type Task = Readonly<{
  id: string;
  kind: TaskKind;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  /** En una tarea manual, su día. En una de otro servicio, la fecha límite que envía el servicio. */
  dueDate: CalendarDate | null;
  /** Día en que se planea hacer una tarea de otro servicio. El servicio no lo ve ni lo cambia. */
  plannedDate: CalendarDate | null;
  /** Hora de inicio `HH:MM` en `APP_TIMEZONE`. Va siempre junto con la duración y con un día. */
  startTime: string | null;
  durationMinutes: number | null;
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
  /** Identificador y color `#RRGGBB` del grupo en su servicio, para reconocerlo en el calendario. */
  sourceGroupId: string | null;
  sourceGroupColor: string | null;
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
  sourceGroupId: string | null;
  sourceGroupColor: string | null;
  kind: TaskKind;
  /** El día que ve la persona: cambia `dueDate` o `plannedDate` según el origen (ver `withDay`). */
  day: CalendarDate | null;
  /** Reemplaza la lista completa. */
  subtasks: readonly Subtask[];
}>;

export type NewTask = Omit<TaskChanges, 'day'> & {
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

function sourceGroupId(value: string | null | undefined, source: string): string | null {
  const id = value?.trim() ?? '';
  if (id.length === 0) return null;
  if (source === MANUAL_SOURCE || id.length > EXTERNAL_ID_MAX) {
    throw new TaskValidationError('Identificador de grupo no válido.', 'sourceGroupId');
  }
  return id;
}

function sourceGroupColor(value: string | null | undefined, source: string): string | null {
  if (value === null || value === undefined) return null;
  if (source === MANUAL_SOURCE || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new TaskValidationError('El color debe tener el formato #RRGGBB.', 'sourceGroupColor');
  }
  return value.toLowerCase();
}

function kind(value: string | undefined, source: string): TaskKind {
  if (value === undefined || value === 'task') return 'task';
  if (value !== 'milestone' || source === MANUAL_SOURCE) {
    throw new TaskValidationError('Tipo no válido.', 'kind');
  }
  return value;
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

/** El día de la tarea: el planeado o, si no se ha planificado, el de vencimiento. */
export const taskDay = (task: Pick<Task, 'plannedDate' | 'dueDate'>): CalendarDate | null =>
  task.plannedDate ?? task.dueDate;

/** Sin día no puede haber hora. */
const withoutOrphanTime = (task: Task): Task =>
  taskDay(task) === null ? { ...task, startTime: null, durationMinutes: null } : task;

/**
 * Cambia el día que ve la persona. En una tarea de otro servicio se guarda aparte, para que el
 * servicio no lo borre al volver a enviar su fecha. Sin día, se vacían ambas fechas.
 */
function withDay(task: Task, value: CalendarDate | null): Task {
  const day = dueDate(value);
  if (day === taskDay(task)) return task;
  if (day === null) return { ...task, plannedDate: null, dueDate: null };
  return task.source === MANUAL_SOURCE ? { ...task, dueDate: day } : { ...task, plannedDate: day };
}

/** Lo que el calendario puede cambiar. Un campo ausente no se toca. */
export type TaskPlan = {
  day?: CalendarDate | null;
  /** `null` la deja de todo el día. */
  startTime?: string | null;
  durationMinutes?: number;
};

export function planTask(task: Task, plan: TaskPlan, now: Date): Task {
  let planned = plan.day === undefined ? task : withDay(task, plan.day);
  if (plan.startTime !== undefined) {
    if (plan.startTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(plan.startTime)) {
      throw new TaskValidationError('La hora debe tener el formato HH:MM.', 'horaInicio');
    }
    if (plan.startTime !== null && taskDay(planned) === null) {
      throw new TaskValidationError('Para tener hora, la tarea necesita un día.', 'horaInicio');
    }
    planned = {
      ...planned,
      startTime: plan.startTime,
      durationMinutes:
        plan.startTime === null ? null : (planned.durationMinutes ?? DEFAULT_DURATION),
    };
  }
  if (plan.durationMinutes !== undefined && plan.startTime !== null) {
    const minutes = plan.durationMinutes;
    if (!Number.isInteger(minutes) || minutes < DURATION_MIN || minutes > DURATION_MAX) {
      throw new TaskValidationError(
        `La duración va de ${DURATION_MIN} a ${DURATION_MAX} minutos.`,
        'duracionMinutos',
      );
    }
    if (planned.startTime === null) {
      throw new TaskValidationError('Una tarea sin hora no tiene duración.', 'duracionMinutos');
    }
    planned = { ...planned, durationMinutes: minutes };
  }
  // Con hora, el día queda fijado aquí: si el servicio mueve su fecha, la hora no se va con ella
  if (planned.startTime !== null && planned.source !== MANUAL_SOURCE) {
    planned = { ...planned, plannedDate: taskDay(planned) };
  }
  return { ...withoutOrphanTime(planned), updatedAt: now };
}

export function newTask(input: NewTask): Task {
  const initialStatus = status(input.status);
  return {
    id: input.id,
    title: title(input.title),
    description: description(input.description),
    status: initialStatus,
    priority: priority(input.priority),
    dueDate: dueDate(input.dueDate),
    plannedDate: null,
    startTime: null,
    durationMinutes: null,
    kind: kind(input.kind, input.source),
    categoryId: categoryId(input.categoryId),
    position: input.position,
    completedAt: initialStatus === 'done' ? input.now : null,
    ...origin(input.source, input.externalId),
    externalUrl: externalUrl(input.externalUrl),
    sourceGroup: sourceGroup(input.sourceGroup, input.source),
    sourceGroupId: sourceGroupId(input.sourceGroupId, input.source),
    sourceGroupColor: sourceGroupColor(input.sourceGroupColor, input.source),
    subtasks: subtasks(input.subtasks),
    createdAt: input.now,
    updatedAt: input.now,
  };
}

/** Aplica solo los campos presentes en `changes`. `null` vacía un campo opcional. */
export function editTask(task: Task, changes: TaskChanges, now: Date): Task {
  const edited: Task = {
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
    ...(changes.sourceGroupId !== undefined && {
      sourceGroupId: sourceGroupId(changes.sourceGroupId, task.source),
    }),
    ...(changes.sourceGroupColor !== undefined && {
      sourceGroupColor: sourceGroupColor(changes.sourceGroupColor, task.source),
    }),
    ...(changes.kind !== undefined && { kind: kind(changes.kind, task.source) }),
    ...(changes.subtasks !== undefined && { subtasks: subtasks(changes.subtasks) }),
    updatedAt: now,
  };
  return withoutOrphanTime(changes.day === undefined ? edited : withDay(edited, changes.day));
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

/** Vencida: su día es anterior a hoy y no está hecha. */
export function isOverdue(
  task: Pick<Task, 'dueDate' | 'plannedDate' | 'status'>,
  today: CalendarDate,
): boolean {
  const day = taskDay(task);
  return day !== null && day < today && task.status !== 'done';
}
