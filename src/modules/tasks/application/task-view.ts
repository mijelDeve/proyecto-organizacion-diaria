import type { CalendarDate } from '@/shared/domain/calendar-date';
import { isOverdue, type Subtask, type Task } from '../domain/task';
import type { TaskPriority } from '../domain/task-priority';
import type { TaskStatus } from '../domain/task-status';

/** Tarea en datos planos y serializables, para la interfaz y la API. Los instantes van en ISO 8601. */
export type TaskView = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: CalendarDate | null;
  categoryId: string | null;
  position: number;
  completedAt: string | null;
  source: string;
  externalId: string | null;
  externalUrl: string | null;
  sourceGroup: string | null;
  subtasks: readonly Subtask[];
  createdAt: string;
  updatedAt: string;
  overdue: boolean;
};

export function toTaskView(task: Task, today: CalendarDate): TaskView {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    categoryId: task.categoryId,
    position: task.position,
    completedAt: task.completedAt?.toISOString() ?? null,
    source: task.source,
    externalId: task.externalId,
    externalUrl: task.externalUrl,
    sourceGroup: task.sourceGroup,
    subtasks: task.subtasks,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    overdue: isOverdue(task, today),
  };
}
