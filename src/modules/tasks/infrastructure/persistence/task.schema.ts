import { sql } from 'drizzle-orm';
import {
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
// Única dependencia entre módulos permitida: la clave foránea entre esquemas.
import { categories } from '@/modules/categories/infrastructure/persistence/category.schema';
import { DURATION_MAX, DURATION_MIN, TASK_KINDS, type Subtask } from '../../domain/task';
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
    plannedDate: date('planned_date', { mode: 'string' }),
    startTime: time('start_time'),
    durationMinutes: integer('duration_minutes'),
    kind: text('kind').notNull().default('task'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    position: doublePrecision('position').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    source: text('source').notNull().default('manual'),
    externalId: text('external_id'),
    externalUrl: text('external_url'),
    sourceGroup: text('source_group'),
    sourceGroupId: text('source_group_id'),
    sourceGroupColor: text('source_group_color'),
    subtasks: jsonb('subtasks').$type<readonly Subtask[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('tasks_status_check', sql`${t.status} in (${list(TASK_STATUSES)})`),
    check('tasks_priority_check', sql`${t.priority} in (${list(TASK_PRIORITIES)})`),
    check('tasks_external_id_check', sql`${t.source} = 'manual' or ${t.externalId} is not null`),
    check('tasks_kind_check', sql`${t.kind} in (${list(TASK_KINDS)})`),
    check('tasks_planned_date_check', sql`${t.source} <> 'manual' or ${t.plannedDate} is null`),
    check(
      'tasks_time_check',
      sql`(${t.startTime} is null) = (${t.durationMinutes} is null) and (${t.startTime} is null or coalesce(${t.plannedDate}, ${t.dueDate}) is not null)`,
    ),
    check(
      'tasks_duration_check',
      sql`${t.durationMinutes} between ${sql.raw(String(DURATION_MIN))} and ${sql.raw(String(DURATION_MAX))}`,
    ),
    unique('tasks_source_external_id_unique').on(t.source, t.externalId),
    index('tasks_status_position_idx').on(t.status, t.position),
    index('tasks_due_date_idx').on(t.dueDate),
    index('tasks_category_id_idx').on(t.categoryId),
    index('tasks_source_updated_at_idx').on(t.source, t.updatedAt),
  ],
);

export type TaskRow = typeof tasks.$inferSelect;
