/**
 * Una fecha de calendario `YYYY-MM-DD`: un día, no un instante.
 * Nunca se convierte con `new Date('YYYY-MM-DD')`, que la interpreta en UTC y puede desplazarla un día.
 */
export type CalendarDate = string;

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isCalendarDate(value: string): value is CalendarDate {
  const match = PATTERN.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
}

function parts(date: CalendarDate): [number, number, number] {
  const match = PATTERN.exec(date);
  if (!match) throw new Error(`Fecha inválida: ${date}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function fromUtc(instant: Date): CalendarDate {
  return instant.toISOString().slice(0, 10);
}

/** Suma (o resta) días de calendario, sin depender de la zona horaria del proceso. */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const [y, m, d] = parts(date);
  return fromUtc(new Date(Date.UTC(y, m - 1, d + days)));
}

/** Día de la semana: 0 = domingo … 6 = sábado. */
export function weekday(date: CalendarDate): number {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Fecha de calendario de un instante en una zona horaria IANA. */
export function calendarDateIn(instant: Date, timeZone: string): CalendarDate {
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
  return formatted; // en-CA da `YYYY-MM-DD`
}

function offsetMs(instant: Date, timeZone: string): number {
  const values = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Instante en que empieza el día `date` en `timeZone`. */
export const startOfDayIn = (date: CalendarDate, timeZone: string): Date =>
  instantIn(date, 0, timeZone);

/** Instante en que el reloj de `timeZone` marca `minutes` después de medianoche del día `date`. */
export function instantIn(date: CalendarDate, minutes: number, timeZone: string): Date {
  const [y, m, d] = parts(date);
  const local = Date.UTC(y, m - 1, d, 0, minutes);
  // Dos pasadas bastan para ajustar el desfase, incluso con cambio de horario.
  let guess = local - offsetMs(new Date(local), timeZone);
  guess = local - offsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/** Lunes de la semana a la que pertenece `date` (la semana va de lunes a domingo). */
export function startOfWeek(date: CalendarDate): CalendarDate {
  return addDays(date, -((weekday(date) + 6) % 7));
}
