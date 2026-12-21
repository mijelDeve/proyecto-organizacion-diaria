import {
  deleteTaskHandler,
  getTaskHandler,
  patchTaskHandler,
} from '@/modules/tasks/infrastructure/http/task.handlers';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return getTaskHandler(request, (await params).id);
}

export async function PATCH(request: Request, { params }: Context) {
  return patchTaskHandler(request, (await params).id);
}

export async function DELETE(request: Request, { params }: Context) {
  return deleteTaskHandler(request, (await params).id);
}
