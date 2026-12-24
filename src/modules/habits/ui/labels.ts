import { isCalendarDate, weekday, type CalendarDate } from '@/shared/domain/calendar-date';
import { WEEK_ORDER, type Weekday } from '../domain/habit';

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
