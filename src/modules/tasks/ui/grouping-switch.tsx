import Link from 'next/link';
import { cn } from '@/shared/ui/utils';
import { filtersToQuery, GROUPING_OPTIONS, type TaskFilters } from './task-filters';

/** Selector de agrupación del listado. */
export function GroupingSwitch({ filters }: { filters: TaskFilters }) {
  return (
    <nav aria-label="Agrupar por" className="mb-4 flex items-center gap-2 text-sm">
      <span className="text-muted-foreground max-md:sr-only" aria-hidden>
        Agrupar por
      </span>
      <div className="bg-secondary flex rounded-lg p-0.5 max-md:flex-1">
        {GROUPING_OPTIONS.map(({ grouping, label }) => {
          const active = filters.grouping === grouping;
          return (
            <Link
              key={grouping}
              href={`/${filtersToQuery({ ...filters, grouping })}`}
              replace
              scroll={false}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'pressable inline-flex h-11 items-center justify-center rounded-md px-3 max-md:flex-1 md:h-8',
                active
                  ? 'bg-card dark:bg-input text-foreground font-medium shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
