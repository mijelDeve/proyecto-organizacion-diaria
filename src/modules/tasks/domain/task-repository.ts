import type { CalendarDate } from '@/shared/domain/calendar-date';
import type { Task } from './task';
import type { TaskCriteria } from './task-criteria';
import type { TaskStatus } from './task-status';

/** Consulta de las tareas de un servicio, ordenadas por (`updatedAt`, `id`). */
export type SourceTaskQuery = {
  source: string;
  externalId?: string;
  status?: TaskStatus;
  /** Solo las modificadas desde este instante (incluido). */
  updatedSince?: Date;
  /** Paginación por cursor: las posteriores a esta clave. */
  after?: { updatedAt: Date; id: string };
  limit: number;
};

/** Tareas para el calendario, de todos los orígenes y sin hitos, ordenadas por `id`. */
export type CalendarTaskQuery = {
  /** Las que tocan esos días (ambos incluidos), o las pendientes sin día. */
  days: { from: CalendarDate; to: CalendarDate } | 'none';
  afterId?: string;
  limit: number;
};

/** Un origen distinto de `manual` y sus grupos (por ejemplo, los proyectos), ordenados. */
export type ExternalSource = { source: string; groups: string[] };

/** Puerto de salida del módulo de tareas. */
export interface TaskRepository {
  findById(id: string): Promise<Task | null>;
  findByExternalId(source: string, externalId: string): Promise<Task | null>;
  list(criteria: TaskCriteria): Promise<Task[]>;
  /**
   * Inserta la tarea. Devuelve `duplicate` si ya existe otra con el mismo (`source`, `externalId`).
   * Lanza `TaskCategoryNotFoundError` si la categoría no existe.
   */
  insert(task: Task): Promise<'inserted' | 'duplicate'>;
  /** Guarda los cambios de una tarea existente. Lanza `TaskCategoryNotFoundError` si la categoría no existe. */
  save(task: Task): Promise<void>;
  /** Guarda solo si nadie la cambió desde `expected`. Comprueba y escribe en una sola operación. */
  saveIfUnchanged(task: Task, expected: Date): Promise<boolean>;
  /** Devuelve `false` si no existía. */
  delete(id: string): Promise<boolean>;
  /** Menor posición de la columna, sin contar `excludingId`. `null` si está vacía. */
  firstPosition(status: TaskStatus, excludingId?: string): Promise<number | null>;
  /** Renumera la columna de `POSITION_STEP` en `POSITION_STEP`, conservando el orden. */
  renumberColumn(status: TaskStatus): Promise<void>;
  /** Ejecuta `work` en una transacción. */
  transaction<T>(work: (repository: TaskRepository) => Promise<T>): Promise<T>;
  /** Número de tareas por `categoryId`. */
  countByCategory(): Promise<Record<string, number>>;
  /** Orígenes distintos de `manual` que tienen alguna tarea, con sus grupos. */
  listExternalSources(): Promise<ExternalSource[]>;
  listBySource(query: SourceTaskQuery): Promise<Task[]>;
  listForCalendar(query: CalendarTaskQuery): Promise<Task[]>;
}

/** Agrupa pares (origen, grupo) en orígenes con sus grupos, en orden alfabético. */
export function groupSources(rows: { source: string; group: string | null }[]): ExternalSource[] {
  const bySource = new Map<string, Set<string>>();
  for (const { source, group } of rows) {
    const groups = bySource.get(source) ?? new Set<string>();
    if (group !== null) groups.add(group);
    bySource.set(source, groups);
  }
  return [...bySource.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([source, groups]) => ({
      source,
      groups: [...groups].sort((a, b) => a.localeCompare(b)),
    }));
}
