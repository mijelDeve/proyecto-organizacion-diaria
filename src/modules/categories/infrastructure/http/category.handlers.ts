import 'server-only';
import { categories } from '@/composition/container';
import { authenticate, handle, json } from '@/shared/infrastructure/http-api';

/** GET /api/v1/categories — para que los servicios conozcan los `id`. */
export function listCategoriesHandler(request: Request) {
  return handle(async () => {
    authenticate(request);
    const list = await categories.list();
    return json({ data: list.map(({ id, name, color }) => ({ id, name, color })) });
  });
}
