import { calendarDateIn, type CalendarDate } from './calendar-date';

export interface Clock {
  now(): Date;
  /** Zona horaria con la que se calcula «hoy» (`APP_TIMEZONE`). */
  readonly timeZone: string;
}

export function today(clock: Clock): CalendarDate {
  return calendarDateIn(clock.now(), clock.timeZone);
}
