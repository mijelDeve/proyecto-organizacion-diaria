import { listCategoriesHandler } from '@/modules/categories/infrastructure/http/category.handlers';

export const GET = (request: Request) => listCategoriesHandler(request);
