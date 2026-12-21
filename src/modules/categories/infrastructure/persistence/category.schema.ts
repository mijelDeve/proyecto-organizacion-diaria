import { sql } from 'drizzle-orm';
import { check, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { CATEGORY_COLORS } from '../../domain/category-color';

const colorList = sql.raw(CATEGORY_COLORS.map((c) => `'${c}'`).join(', '));

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    color: text('color').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('categories_name_lower_unique').on(sql`lower(${t.name})`),
    check('categories_color_check', sql`${t.color} in (${colorList})`),
  ],
);

export type CategoryRow = typeof categories.$inferSelect;
