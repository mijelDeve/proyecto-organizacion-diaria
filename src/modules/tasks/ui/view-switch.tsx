import { KanbanSquareIcon, ListIcon } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/shared/ui/utils';
import { filtersToQuery, type TaskFilters, type TaskViewMode } from './task-filters';

const OPTIONS: { view: TaskViewMode; label: string; icon: typeof ListIcon }[] = [
  { view: 'list', label: 'Lista', icon: ListIcon },
  { view: 'kanban', label: 'Kanban', icon: KanbanSquareIcon },
];

/** Selector de vista. En móvil solo muestra los iconos. */
export function ViewSwitch({
  filters,
  compact = false,
}: {
  filters: TaskFilters;
  compact?: boolean;
}) {
  return (
    <nav aria-label="Vista" className="bg-secondary inline-flex rounded-lg p-0.5">
      {OPTIONS.map(({ view, label, icon: Icon }) => {
        const active = filters.view === view;
        return (
          <Link
            key={view}
            href={`/${filtersToQuery({ ...filters, view })}`}
            replace
            scroll={false}
            aria-current={active ? 'page' : undefined}
            aria-label={compact ? `Vista ${label.toLowerCase()}` : undefined}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-md text-sm transition-colors duration-150',
              compact ? 'size-10' : 'h-8 px-3',
              active
                ? 'bg-card dark:bg-input text-foreground font-medium shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" aria-hidden />
            {!compact && label}
          </Link>
        );
      })}
    </nav>
  );
}
