import { isCalendarDate, type CalendarDate } from '@/shared/domain/calendar-date';
import { isTaskPriority, type TaskPriority } from '../domain/task-priority';
import { SOURCE_PATTERN } from '../domain/task-source';

export type TaskViewMode = 'list' | 'kanban';
/** Cómo se agrupa el listado. El kanban no la usa. */
export type TaskGrouping = 'date' | 'priority' | 'category';
export type DateFilterKind = 'today' | 'tomorrow' | 'upcoming' | 'none' | 'all';
export type DateFilterValue = { kind: DateFilterKind } | { kind: 'date'; date: CalendarDate };

/** Estado de la pantalla de tareas. Vive en la URL. */
export type TaskFilters = {
  view: TaskViewMode;
  grouping: TaskGrouping;
  date: DateFilterValue;
  categoryId?: string;
  priority?: TaskPriority;
  source?: string;
  /** Grupo dentro del origen (por ejemplo, un proyecto). Solo junto con `source`. */
  sourceGroup?: string;
  q?: string;
  allCompleted: boolean;
};

/** Opciones del filtro de fecha y su valor en la URL (`?fecha=`). */
export const DATE_OPTIONS: { kind: DateFilterKind; param: string; label: string }[] = [
  { kind: 'today', param: 'hoy', label: 'Hoy' },
  { kind: 'tomorrow', param: 'manana', label: 'Mañana' },
  { kind: 'upcoming', param: 'proximos-7-dias', label: 'Próximos 7 días' },
  { kind: 'none', param: 'sin-fecha', label: 'Sin fecha' },
  { kind: 'all', param: 'todas', label: 'Todas' },
];

/** Opciones de agrupación del listado y su valor en la URL (`?agrupar=`). */
export const GROUPING_OPTIONS: { grouping: TaskGrouping; param: string; label: string }[] = [
  { grouping: 'date', param: 'fecha', label: 'Fecha' },
  { grouping: 'priority', param: 'prioridad', label: 'Prioridad' },
  { grouping: 'category', param: 'categoria', label: 'Categoría' },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function read(params: RawParams, key: string): string | undefined {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first ?? undefined;
}

/** Lee los filtros de la URL. Un valor inválido se ignora y se usa el predeterminado. */
export function parseTaskFilters(params: RawParams): TaskFilters {
  const fecha = read(params, 'fecha');
  const option = DATE_OPTIONS.find((o) => o.param === fecha);
  const date: DateFilterValue = option
    ? { kind: option.kind }
    : fecha && isCalendarDate(fecha)
      ? { kind: 'date', date: fecha }
      : { kind: 'today' };

  const agrupar = read(params, 'agrupar');
  const categoryId = read(params, 'categoria');
  const priority = read(params, 'prioridad');
  const source = read(params, 'origen');
  const validSource =
    source && (source === 'manual' || SOURCE_PATTERN.test(source)) ? source : undefined;
  const group = read(params, 'grupo')?.trim().slice(0, 80);
  const q = read(params, 'q')?.trim().slice(0, 200);

  return {
    view: read(params, 'vista') === 'kanban' ? 'kanban' : 'list',
    grouping: GROUPING_OPTIONS.find((o) => o.param === agrupar)?.grouping ?? 'date',
    date,
    categoryId: categoryId && UUID.test(categoryId) ? categoryId.toLowerCase() : undefined,
    priority: priority && isTaskPriority(priority) ? priority : undefined,
    source: validSource,
    sourceGroup: validSource && validSource !== 'manual' && group ? group : undefined,
    q: q || undefined,
    allCompleted: read(params, 'completadas') === 'todas',
  };
}

/** Convierte los filtros en la query de la URL, omitiendo los valores predeterminados. */
export function filtersToQuery(filters: TaskFilters): string {
  const params = new URLSearchParams();
  if (filters.view === 'kanban') params.set('vista', 'kanban');
  if (filters.grouping !== 'date') {
    params.set('agrupar', GROUPING_OPTIONS.find((o) => o.grouping === filters.grouping)!.param);
  }
  if (filters.date.kind === 'date') params.set('fecha', filters.date.date);
  else if (filters.date.kind !== 'today') {
    const kind = filters.date.kind;
    params.set('fecha', DATE_OPTIONS.find((o) => o.kind === kind)!.param);
  }
  if (filters.categoryId) params.set('categoria', filters.categoryId);
  if (filters.priority) params.set('prioridad', filters.priority);
  if (filters.source) params.set('origen', filters.source);
  if (filters.source && filters.sourceGroup) params.set('grupo', filters.sourceGroup);
  if (filters.q) params.set('q', filters.q);
  if (filters.allCompleted) params.set('completadas', 'todas');
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Hay algún filtro del panel (categoría, prioridad u origen) activo. */
export function hasPanelFilters(filters: TaskFilters): boolean {
  return Boolean(filters.categoryId || filters.priority || filters.source);
}

/** Fecha predeterminada al crear: la del filtro si es un solo día; «Sin fecha» no asigna; si no, hoy. */
export function defaultDueDate(
  filter: DateFilterValue,
  today: CalendarDate,
  tomorrow: CalendarDate,
): CalendarDate | null {
  switch (filter.kind) {
    case 'date':
      return filter.date;
    case 'tomorrow':
      return tomorrow;
    case 'none':
      return null;
    default:
      return today;
  }
}
