import type { Clock } from './clock';
import type { IdGenerator } from './id-generator';

/** Reloj fijo para pruebas. */
export class FixedClock implements Clock {
  constructor(
    private instant: Date = new Date('2026-12-21T15:00:00.000Z'),
    readonly timeZone: string = 'America/Lima',
  ) {}

  now(): Date {
    return new Date(this.instant);
  }

  set(instant: Date | string): void {
    this.instant = new Date(instant);
  }

  advance(ms: number): void {
    this.instant = new Date(this.instant.getTime() + ms);
  }
}

/** UUIDs deterministas para pruebas. */
export class SequentialIds implements IdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `00000000-0000-4000-8000-${this.counter.toString().padStart(12, '0')}`;
  }
}
