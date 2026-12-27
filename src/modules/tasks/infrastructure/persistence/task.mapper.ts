import type { Task } from '../../domain/task';
import { isTaskPriority } from '../../domain/task-priority';
import { isTaskStatus } from '../../domain/task-status';
import type { TaskRow } from './task.schema';

export function toTask(row: TaskRow): Task {
  if (!isTaskStatus(row.status) || !isTaskPriority(row.priority)) {
    throw new Error(`Fila de tarea inválida: ${row.id}`);
  }
  return {
    ...row,
    status: row.status,
    priority: row.priority,
    kind: row.kind === 'milestone' ? 'milestone' : 'task',
    // PostgreSQL devuelve `HH:MM:SS`
    startTime: row.startTime?.slice(0, 5) ?? null,
  };
}

export function toTaskRow(task: Task): TaskRow {
  return { ...task };
}
