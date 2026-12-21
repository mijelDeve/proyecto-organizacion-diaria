import { isCalendarDate, type CalendarDate } from '@/shared/domain/calendar-date';
import type { TaskPriority } from '../domain/task-priority';
import type { TaskStatus } from '../domain/task-status';

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Por hacer',
  in_progress: 'En progreso',
  done: 'Hecho',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
};

const dayFormat = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const dayWithYearFormat = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** «lun, 21 dic». Se construye en UTC a partir de las partes: nunca con `new Date('YYYY-MM-DD')`. */
export function formatDay(date: CalendarDate, today?: CalendarDate): string {
  if (!isCalendarDate(date)) return date;
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const instant = new Date(Date.UTC(y, m - 1, d));
  const sameYear = !today || today.slice(0, 4) === date.slice(0, 4);
  return (sameYear ? dayFormat : dayWithYearFormat).format(instant).replace('.', '');
}

/** «Hoy», «Mañana», «Ayer» o la fecha. */
export function relativeDay(
  date: CalendarDate,
  today: CalendarDate,
  tomorrow: CalendarDate,
  yesterday: CalendarDate,
) {
  if (date === today) return 'Hoy';
  if (date === tomorrow) return 'Mañana';
  if (date === yesterday) return 'Ayer';
  return formatDay(date, today);
}
