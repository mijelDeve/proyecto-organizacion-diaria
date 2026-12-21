import type { TaskRepository } from '../domain/task-repository';

/** Número de tareas de cada categoría, por `categoryId`. */
export function countTasksByCategory({ tasks }: { tasks: TaskRepository }) {
  return tasks.countByCategory();
}
