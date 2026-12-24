import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const habits = pgTable(
  'habits',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    /** Máscara de bits: el bit `n` es el día `n` (0 = domingo … 6 = sábado). */
    weekdays: smallint('weekdays').notNull(),
    position: integer('position').notNull(),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('habits_weekdays_check', sql`${t.weekdays} between 1 and 127`),
    index('habits_position_idx').on(t.position),
  ],
);

/** Un día cumplido. Que exista la fila es que se hizo; desmarcar la borra. */
export const habitChecks = pgTable(
  'habit_checks',
  {
    habitId: uuid('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.date] }), index('habit_checks_date_idx').on(t.date)],
);

export type HabitRow = typeof habits.$inferSelect;
