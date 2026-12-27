import { categories, tasks } from '@/composition/container';
import { parseTaskFilters } from '@/modules/tasks/ui/task-filters';
import { TasksScreen } from '@/modules/tasks/ui/tasks-screen';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseTaskFilters(params);
  const [board, categoryList, linkedTask] = await Promise.all([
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
    // `/?tarea=<id>` (desde el calendario) abre esa tarea
    typeof params.tarea === 'string' ? tasks.find(params.tarea) : null,
  ]);
  return (
    <TasksScreen
      board={board}
      categories={categoryList}
      filters={filters}
      linkedTask={linkedTask}
    />
  );
}
