import type { Metadata } from 'next';
import { connection } from 'next/server';
import { categories, tasks } from '@/composition/container';
import { CategoriesScreen } from '@/modules/categories/ui/categories-screen';

export const metadata: Metadata = { title: 'Categorías · Mis Tareas' };

export default async function CategoriesPage() {
  // Se renderiza en cada petición: lee la base de datos
  await connection();
  const [categoryList, taskCounts] = await Promise.all([
    categories.list(),
    tasks.countByCategory(),
  ]);
  return <CategoriesScreen categories={categoryList} taskCounts={taskCounts} />;
}
