import { isCalendarDate, weekday, type CalendarDate } from '@/shared/domain/calendar-date';
import { WEEK_ORDER, type Weekday } from '../domain/habit';
import { PROGRESS_RANGES, type ProgressRange } from '../domain/habit-stats';

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: 'Lu',
  2: 'Ma',
  3: 'Mi',
  4: 'Ju',
  5: 'Vi',
  6: 'Sá',
  0: 'Do',
};

export const WEEKDAY_LONG: Record<Weekday, string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
  0: 'domingo',
};

/** `?semana=YYYY-MM-DD`: un valor inválido se ignora y se muestra la semana actual. */
export function parseWeekParam(value: string | string[] | undefined): CalendarDate | undefined {
  return typeof value === 'string' && isCalendarDate(value) ? value : undefined;
}

function parts(date: CalendarDate) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return { y, m, d };
}

/** Día del mes, sin pasar por `new Date('YYYY-MM-DD')`. */
export const dayOfMonth = (date: CalendarDate) => parts(date).d;

export const weekdayOf = (date: CalendarDate) => weekday(date) as Weekday;

/** «martes 22». */
export function dayLabel(date: CalendarDate): string {
  return `${WEEKDAY_LONG[weekdayOf(date)]} ${dayOfMonth(date)}`;
}

const monthFormat = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: 'UTC' });
const month = (date: CalendarDate) => {
  const { y, m } = parts(date);
  return monthFormat.format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '');
};

/** «21 – 27 dic» o «28 dic – 3 ene». */
export function weekRangeLabel(start: CalendarDate, end: CalendarDate): string {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${dayOfMonth(start)} – ${dayOfMonth(end)} ${month(end)}`
    : `${dayOfMonth(start)} ${month(start)} – ${dayOfMonth(end)} ${month(end)}`;
}

/** «Todos los días», «Lunes a viernes», «Fines de semana» o «Lu, Mi, Vi». */
export function scheduleLabel(weekdays: readonly Weekday[]): string {
  const key = WEEK_ORDER.filter((d) => weekdays.includes(d)).join(',');
  if (key === '1,2,3,4,5,6,0') return 'Todos los días';
  if (key === '1,2,3,4,5') return 'Lunes a viernes';
  if (key === '6,0') return 'Fines de semana';
  return WEEK_ORDER.filter((d) => weekdays.includes(d))
    .map((d) => WEEKDAY_SHORT[d])
    .join(', ');
}

export function streakLabel(days: number): string {
  return days === 1 ? '1 día seguido' : `${days} días seguidos`;
}

export const RANGE_LABELS: Record<ProgressRange, string> = {
  30: '30 días',
  90: '3 meses',
  365: '12 meses',
};

/** `?rango=30|90|365`: un valor inválido muestra los últimos 30 días. */
export function parseRangeParam(value: string | string[] | undefined): ProgressRange {
  const number = Number(value);
  return (PROGRESS_RANGES as readonly number[]).includes(number) ? (number as ProgressRange) : 30;
}

/** «14 dic». */
export function shortDate(date: CalendarDate): string {
  return `${dayOfMonth(date)} ${month(date)}`;
}

export function percent(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)} %`;
}
