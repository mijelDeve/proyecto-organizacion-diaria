import { planTaskHandler } from '@/modules/tasks/infrastructure/http/calendar.handlers';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  return planTaskHandler(request, (await params).id);
}
