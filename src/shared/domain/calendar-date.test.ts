import { describe, expect, it } from 'vitest';
import {
  addDays,
  calendarDateIn,
  isCalendarDate,
  startOfDayIn,
  startOfWeek,
  weekday,
} from './calendar-date';

describe('CalendarDate', () => {
  it('valida el formato y los días reales', () => {
    expect(isCalendarDate('2026-12-21')).toBe(true);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(isCalendarDate('2027-02-29')).toBe(false);
    expect(isCalendarDate('2026-13-01')).toBe(false);
    expect(isCalendarDate('2026-1-01')).toBe(false);
    expect(isCalendarDate('2026-12-21T00:00')).toBe(false);
  });

  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-21', 6)).toBe('2026-12-27');
    expect(weekday('2026-12-21')).toBe(1);
  });

  it('a las 23:30 en Lima sigue siendo el mismo día, aunque en UTC ya sea el siguiente', () => {
    // 23:30 del 21 en Lima (UTC-5) = 04:30 del 22 en UTC
    expect(calendarDateIn(new Date('2026-12-22T04:30:00Z'), 'America/Lima')).toBe('2026-12-21');
    expect(calendarDateIn(new Date('2026-12-22T05:00:00Z'), 'America/Lima')).toBe('2026-12-22');
  });

  it('la semana empieza el lunes', () => {
    expect(startOfWeek('2026-12-21')).toBe('2026-12-21'); // lunes
    expect(startOfWeek('2026-12-23')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21'); // domingo
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28'); // cruza el año
  });

  it('calcula el inicio del día en una zona horaria', () => {
    expect(startOfDayIn('2026-12-21', 'America/Lima').toISOString()).toBe(
      '2026-12-21T05:00:00.000Z',
    );
    expect(startOfDayIn('2026-12-21', 'UTC').toISOString()).toBe('2026-12-21T00:00:00.000Z');
    // Madrid en horario de verano (UTC+2) y de invierno (UTC+1)
    expect(startOfDayIn('2026-07-01', 'Europe/Madrid').toISOString()).toBe(
      '2026-06-30T22:00:00.000Z',
    );
    expect(startOfDayIn('2026-12-21', 'Europe/Madrid').toISOString()).toBe(
      '2026-12-20T23:00:00.000Z',
    );
  });
});
