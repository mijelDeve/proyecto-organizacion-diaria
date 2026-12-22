import { categories, tasks } from '@/composition/container';
import { parseTaskFilters } from '@/modules/tasks/ui/task-filters';
import { TasksScreen } from '@/modules/tasks/ui/tasks-screen';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseTaskFilters(await searchParams);
  const [board, categoryList] = await Promise.all([
    tasks.list({
      date: filters.date,
      categoryId: filters.categoryId,
      priority: filters.priority,
      source: filters.source,
      sourceGroup: filters.sourceGroup,
      search: filters.q,
      allCompleted: filters.allCompleted,
    }),
    categories.list(),
  ]);
  return <TasksScreen board={board} categories={categoryList} filters={filters} />;
}
