import 'server-only';
import {
  and,
  between,
  count,
  eq,
  gt,
  gte,
  ilike,
  isNotNull,
  isNull,
  lt,
  min,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  pgErrorCode,
  type Database,
  type DatabaseExecutor,
} from '@/shared/infrastructure/database';
import { addDays } from '@/shared/domain/calendar-date';
import type { Task } from '../../domain/task';
import type { DateCriteria, TaskCriteria } from '../../domain/task-criteria';
import { TaskCategoryNotFoundError } from '../../domain/task-errors';
import { POSITION_STEP } from '../../domain/task-position';
import {
  groupSources,
  type CalendarTaskQuery,
  type SourceTaskQuery,
  type TaskRepository,
} from '../../domain/task-repository';
import { MANUAL_SOURCE } from '../../domain/task-source';
import type { TaskStatus } from '../../domain/task-status';
import { toTask, toTaskRow } from './task.mapper';
import { tasks } from './task.schema';

const FOREIGN_KEY_VIOLATION = '23503';

/** El día de la tarea, como `taskDay` en el dominio. */
const day = sql<string>`coalesce(${tasks.plannedDate}, ${tasks.dueDate})`;

const overdue = (today: string) => and(lt(day, today), ne(tasks.status, 'done'));

function dateCondition(date: DateCriteria): SQL | undefined {
  switch (date.kind) {
    case 'today':
      return or(
        overdue(date.today),
        eq(day, date.today),
        gte(tasks.completedAt, date.completedSince),
      );
    case 'upcoming':
      return or(overdue(date.today), between(day, date.today, date.until));
    case 'on':
      return eq(day, date.date);
    case 'none':
      return isNull(day);
    case 'all':
      return undefined;
  }
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Traduce los criterios a SQL; `matchesCriteria` del dominio es la referencia. */
function whereOf(criteria: TaskCriteria): SQL | undefined {
  return and(
    dateCondition(criteria.date),
    criteria.completedSince
      ? or(ne(tasks.status, 'done'), gte(tasks.completedAt, criteria.completedSince))
      : undefined,
    criteria.categoryId !== undefined ? eq(tasks.categoryId, criteria.categoryId) : undefined,
    criteria.priority !== undefined ? eq(tasks.priority, criteria.priority) : undefined,
    criteria.source !== undefined ? eq(tasks.source, criteria.source) : undefined,
    criteria.sourceGroup !== undefined ? eq(tasks.sourceGroup, criteria.sourceGroup) : undefined,
    criteria.search ? ilike(tasks.title, `%${escapeLike(criteria.search)}%`) : undefined,
  );
}

function rethrowCategoryMissing(error: unknown): never {
  if (pgErrorCode(error) === FOREIGN_KEY_VIOLATION) throw new TaskCategoryNotFoundError();
  throw error;
}

export class DrizzleTaskRepository implements TaskRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async findById(id: string) {
    const [row] = await this.db.select().from(tasks).where(eq(tasks.id, id));
    return row ? toTask(row) : null;
  }

  async findByExternalId(source: string, externalId: string) {
    const [row] = await this.db
      .select()
      .from(tasks)
      .where(and(eq(tasks.source, source), eq(tasks.externalId, externalId)));
    return row ? toTask(row) : null;
  }

  async list(criteria: TaskCriteria) {
    const rows = await this.db.select().from(tasks).where(whereOf(criteria));
    return rows.map(toTask);
  }

  async insert(task: Task) {
    try {
      const inserted = await this.db
        .insert(tasks)
        .values(toTaskRow(task))
        .onConflictDoNothing({ target: [tasks.source, tasks.externalId] })
        .returning({ id: tasks.id });
      return inserted.length > 0 ? ('inserted' as const) : ('duplicate' as const);
    } catch (error) {
      rethrowCategoryMissing(error);
    }
  }

  async save(task: Task) {
    // `source` y `externalId` no cambian nunca
    const { id: _id, source: _source, externalId: _externalId, ...fields } = toTaskRow(task);
    try {
      await this.db.update(tasks).set(fields).where(eq(tasks.id, task.id));
    } catch (error) {
      rethrowCategoryMissing(error);
    }
  }

  async saveIfUnchanged(task: Task, expected: Date) {
    const { id: _id, source: _source, externalId: _externalId, ...fields } = toTaskRow(task);
    const saved = await this.db
      .update(tasks)
      .set(fields)
      // El instante viaja con milisegundos; PostgreSQL guarda microsegundos
      .where(
        and(
          eq(tasks.id, task.id),
          sql`date_trunc('milliseconds', ${tasks.updatedAt}) = ${expected.toISOString()}::timestamptz`,
        ),
      )
      .returning({ id: tasks.id });
    return saved.length > 0;
  }

  async delete(id: string) {
    const deleted = await this.db.delete(tasks).where(eq(tasks.id, id)).returning({ id: tasks.id });
    return deleted.length > 0;
  }

  async firstPosition(status: TaskStatus, excludingId?: string) {
    const [row] = await this.db
      .select({ first: min(tasks.position) })
      .from(tasks)
      .where(and(eq(tasks.status, status), excludingId ? ne(tasks.id, excludingId) : undefined));
    return row?.first ?? null;
  }

  async renumberColumn(status: TaskStatus) {
    await this.db.execute(sql`
      update ${tasks} set position = ranked.n * ${POSITION_STEP}
      from (
        select id, row_number() over (order by position, id) as n
        from ${tasks} where status = ${status}
      ) as ranked
      where ${tasks.id} = ranked.id`);
  }

  async transaction<T>(work: (repository: TaskRepository) => Promise<T>): Promise<T> {
    // Dentro de otra transacción, Drizzle abre un savepoint
    return (this.db as Database).transaction((tx) => work(new DrizzleTaskRepository(tx)));
  }

  async countByCategory() {
    const rows = await this.db
      .select({ categoryId: tasks.categoryId, total: count() })
      .from(tasks)
      .where(isNotNull(tasks.categoryId))
      .groupBy(tasks.categoryId);
    return Object.fromEntries(rows.map((row) => [row.categoryId!, row.total]));
  }

  async listExternalSources() {
    const rows = await this.db
      .selectDistinct({ source: tasks.source, group: tasks.sourceGroup })
      .from(tasks)
      .where(ne(tasks.source, MANUAL_SOURCE))
      .orderBy(tasks.source, tasks.sourceGroup);
    return groupSources(rows);
  }

  async listForCalendar({ days, afterId, limit }: CalendarTaskQuery) {
    const rows = await this.db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.kind, 'task'),
          afterId ? gt(tasks.id, afterId) : undefined,
          days === 'none'
            ? and(isNull(day), ne(tasks.status, 'done'))
            : or(
                between(day, days.from, days.to),
                // Empezó el día anterior y pasa la medianoche
                and(
                  eq(day, addDays(days.from, -1)),
                  sql`extract(epoch from ${tasks.startTime}) / 60 + ${tasks.durationMinutes} > 1440`,
                ),
              ),
        ),
      )
      .orderBy(tasks.id)
      .limit(limit);
    return rows.map(toTask);
  }

  async listBySource(query: SourceTaskQuery) {
    const rows = await this.db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.source, query.source),
          query.externalId !== undefined ? eq(tasks.externalId, query.externalId) : undefined,
          query.status !== undefined ? eq(tasks.status, query.status) : undefined,
          query.updatedSince ? gte(tasks.updatedAt, query.updatedSince) : undefined,
          query.after
            ? sql`(${tasks.updatedAt}, ${tasks.id}) > (${query.after.updatedAt}, ${query.after.id})`
            : undefined,
        ),
      )
      .orderBy(tasks.updatedAt, tasks.id)
      .limit(query.limit);
    return rows.map(toTask);
  }
}
