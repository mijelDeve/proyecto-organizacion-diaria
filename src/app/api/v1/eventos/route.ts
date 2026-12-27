import { listEventsHandler } from '@/modules/tasks/infrastructure/http/calendar.handlers';

export const GET = (request: Request) => listEventsHandler(request);
