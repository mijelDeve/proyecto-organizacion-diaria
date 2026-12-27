import { addDays } from '@/shared/domain/calendar-date';
import { taskDay, type Task } from '../../domain/task';
import { matchesCriteria, type TaskCriteria } from '../../domain/task-criteria';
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

/** Repositorio en memoria para las pruebas unitarias. */
export class InMemoryTaskRepository implements TaskRepository {
  private rows = new Map<string, Task>();
  /** Si se define, las categorías que no estén aquí se rechazan, como haría la clave foránea. */
  knownCategoryIds?: Set<string>;

  constructor(initial: Task[] = []) {
    for (const task of initial) this.rows.set(task.id, task);
  }

  all(): Task[] {
    return [...this.rows.values()];
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }

  async findByExternalId(source: string, externalId: string) {
    return this.all().find((t) => t.source === source && t.externalId === externalId) ?? null;
  }

  async list(criteria: TaskCriteria) {
    return this.all().filter((task) => matchesCriteria(task, criteria));
  }

  private checkCategory(task: Task) {
    if (task.categoryId && this.knownCategoryIds && !this.knownCategoryIds.has(task.categoryId)) {
      throw new TaskCategoryNotFoundError();
    }
  }

  async insert(task: Task) {
    this.checkCategory(task);
    if (task.externalId && (await this.findByExternalId(task.source, task.externalId))) {
      return 'duplicate' as const;
    }
    this.rows.set(task.id, task);
    return 'inserted' as const;
  }

  async save(task: Task) {
    this.checkCategory(task);
    this.rows.set(task.id, task);
  }

  async delete(id: string) {
    return this.rows.delete(id);
  }

  async firstPosition(status: TaskStatus, excludingId?: string) {
    const positions = this.all()
      .filter((t) => t.status === status && t.id !== excludingId)
      .map((t) => t.position);
    return positions.length > 0 ? Math.min(...positions) : null;
  }

  async renumberColumn(status: TaskStatus) {
    const column = this.all()
      .filter((t) => t.status === status)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    column.forEach((task, index) =>
      this.rows.set(task.id, { ...task, position: (index + 1) * POSITION_STEP }),
    );
  }

  async transaction<T>(work: (repository: TaskRepository) => Promise<T>): Promise<T> {
    const snapshot = new Map(this.rows);
    try {
      return await work(this);
    } catch (error) {
      this.rows = snapshot;
      throw error;
    }
  }

  async countByCategory() {
    const counts: Record<string, number> = {};
    for (const task of this.rows.values()) {
      if (task.categoryId) counts[task.categoryId] = (counts[task.categoryId] ?? 0) + 1;
    }
    return counts;
  }

  async listExternalSources() {
    return groupSources(
      this.all()
        .filter((t) => t.source !== MANUAL_SOURCE)
        .map((t) => ({ source: t.source, group: t.sourceGroup })),
    );
  }

  async saveIfUnchanged(task: Task, expected: Date) {
    if (this.rows.get(task.id)?.updatedAt.getTime() !== expected.getTime()) return false;
    await this.save(task);
    return true;
  }

  async listForCalendar({ days, afterId, limit }: CalendarTaskQuery) {
    const touches = (t: Task) => {
      const day = taskDay(t);
      if (days === 'none') return day === null && t.status !== 'done';
      if (day === null) return false;
      const [hours, minutes] = (t.startTime ?? '00:00').split(':').map(Number) as [number, number];
      const crosses = hours * 60 + minutes + (t.durationMinutes ?? 0) > 1440;
      return (day >= days.from && day <= days.to) || (crosses && addDays(day, 1) === days.from);
    };
    return this.all()
      .filter((t) => t.kind === 'task' && (!afterId || t.id > afterId) && touches(t))
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .slice(0, limit);
  }

  async listBySource(query: SourceTaskQuery) {
    const key = (t: Task) => [t.updatedAt.getTime(), t.id] as const;
    return this.all()
      .filter(
        (t) =>
          t.source === query.source &&
          (query.externalId === undefined || t.externalId === query.externalId) &&
          (query.status === undefined || t.status === query.status) &&
          (query.updatedSince === undefined || t.updatedAt >= query.updatedSince) &&
          (query.after === undefined ||
            key(t)[0] > query.after.updatedAt.getTime() ||
            (key(t)[0] === query.after.updatedAt.getTime() && t.id > query.after.id)),
      )
      .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime() || (a.id < b.id ? -1 : 1))
      .slice(0, query.limit);
  }
}
