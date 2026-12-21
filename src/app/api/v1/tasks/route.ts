import {
  createTaskHandler,
  listTasksHandler,
} from '@/modules/tasks/infrastructure/http/task.handlers';

export const GET = (request: Request) => listTasksHandler(request);
export const POST = (request: Request) => createTaskHandler(request);
