import { sql } from 'drizzle-orm';
import {
  check,
  date,
  doublePrecision,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
// Única dependencia entre módulos permitida: la clave foránea entre esquemas.
import { categories } from '@/modules/categories/infrastructure/persistence/category.schema';
import type { Subtask } from '../../domain/task';
import { TASK_PRIORITIES } from '../../domain/task-priority';
import { TASK_STATUSES } from '../../domain/task-status';

const list = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status').notNull(),
    priority: text('priority').notNull().default('medium'),
    dueDate: date('due_date', { mode: 'string' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    position: doublePrecision('position').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    source: text('source').notNull().default('manual'),
    externalId: text('external_id'),
    externalUrl: text('external_url'),
    sourceGroup: text('source_group'),
    subtasks: jsonb('subtasks').$type<readonly Subtask[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('tasks_status_check', sql`${t.status} in (${list(TASK_STATUSES)})`),
    check('tasks_priority_check', sql`${t.priority} in (${list(TASK_PRIORITIES)})`),
    check('tasks_external_id_check', sql`${t.source} = 'manual' or ${t.externalId} is not null`),
    unique('tasks_source_external_id_unique').on(t.source, t.externalId),
    index('tasks_status_position_idx').on(t.status, t.position),
    index('tasks_due_date_idx').on(t.dueDate),
    index('tasks_category_id_idx').on(t.categoryId),
    index('tasks_source_updated_at_idx').on(t.source, t.updatedAt),
  ],
);

export type TaskRow = typeof tasks.$inferSelect;
