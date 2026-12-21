import type { Task } from '../../domain/task';
import { isTaskPriority } from '../../domain/task-priority';
import { isTaskStatus } from '../../domain/task-status';
import type { TaskRow } from './task.schema';

export function toTask(row: TaskRow): Task {
  if (!isTaskStatus(row.status) || !isTaskPriority(row.priority)) {
    throw new Error(`Fila de tarea inválida: ${row.id}`);
  }
  return { ...row, status: row.status, priority: row.priority };
}

export function toTaskRow(task: Task): TaskRow {
  return { ...task };
}
