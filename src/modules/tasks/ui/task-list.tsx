'use client';

import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { CategoryDot } from '@/shared/ui/category-dot';
import { cn } from '@/shared/ui/utils';
import type { TaskView } from '../application/task-view';
import { formatDay, PRIORITY_LABELS } from './labels';
import { PRIORITY_ICONS } from './priority-label';
import type { ListGroup } from './regroup-tasks';
import type { DayContext } from './task-meta';
import { TaskRow } from './task-row';
import type { CategoryOption } from './types';

type TaskListProps = {
  groups: ListGroup[];
  categories: Map<string, CategoryOption>;
  days: DayContext;
  /** Enlace a «Ver todas las completadas», si las completadas están limitadas a 7 días. */
  allCompletedHref?: string;
  onOpen: (task: TaskView) => void;
  onToggle: (task: TaskView, done: boolean) => void;
};

function groupTitle(group: ListGroup, today: string): string {
  switch (group.kind) {
    case 'overdue':
      return 'Vencidas';
    case 'today':
      return 'Hoy';
    case 'tomorrow':
      return 'Mañana';
    case 'none':
      return 'Sin fecha';
    case 'done':
      return 'Completadas';
    case 'priority':
      return `Prioridad ${PRIORITY_LABELS[group.priority].toLowerCase()}`;
    case 'category':
      return group.category?.name ?? 'Sin categoría';
    case 'date': {
      const label = formatDay(group.date!, today);
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
  }
}

/** Icono de prioridad o punto de color de la categoría, junto al título del grupo. */
function GroupMark({ group }: { group: ListGroup }) {
  if (group.kind === 'priority') {
    const Icon = PRIORITY_ICONS[group.priority];
    return (
      <Icon className={cn('size-4', group.priority === 'high' && 'text-primary')} aria-hidden />
    );
  }
  if (group.kind === 'category' && group.category) {
    return <CategoryDot color={group.category.color} />;
  }
  return null;
}

export function TaskList({
  groups,
  categories,
  days,
  allCompletedHref,
  onOpen,
  onToggle,
}: TaskListProps) {
  const renderRows = (group: ListGroup) => (
    <ul className="flex flex-col">
      {group.tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          // El dato que ya da el título del grupo no se repite en cada fila
          category={
            group.kind !== 'category' && task.categoryId
              ? categories.get(task.categoryId)
              : undefined
          }
          days={days}
          showDate={group.kind !== 'today' && group.kind !== 'tomorrow' && group.kind !== 'date'}
          showPriority={group.kind !== 'priority'}
          onOpen={onOpen}
          onToggle={onToggle}
        />
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => {
        const title = groupTitle(group, days.today);
        if (group.kind === 'done') {
          return (
            <details key={group.key} className="group">
              <summary className="text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer list-none items-center gap-1 px-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <ChevronRightIcon
                  className="size-4 transition-transform duration-150 group-open:rotate-90"
                  aria-hidden
                />
                {title}
                <span className="text-muted-foreground font-normal">({group.tasks.length})</span>
              </summary>
              <div className="mt-1">{renderRows(group)}</div>
            </details>
          );
        }
        if (group.kind === 'priority' || group.kind === 'category') {
          return (
            <section
              key={group.key}
              aria-label={title}
              className="bg-card overflow-hidden rounded-xl border"
            >
              <h2 className="bg-secondary/60 flex min-h-11 items-center gap-2 border-b px-4 text-sm font-semibold">
                <GroupMark group={group} />
                <span className="min-w-0 truncate">{title}</span>
                <span className="text-muted-foreground ml-auto font-normal tabular-nums">
                  {group.tasks.length}
                </span>
              </h2>
              <div className="p-1">{renderRows(group)}</div>
            </section>
          );
        }
        return (
          <section key={group.key} aria-label={title}>
            <h2
              className={
                group.kind === 'overdue'
                  ? 'text-destructive px-2 pb-1 text-sm font-semibold'
                  : 'text-muted-foreground px-2 pb-1 text-sm font-semibold'
              }
            >
              {title} <span className="font-normal">({group.tasks.length})</span>
            </h2>
            {renderRows(group)}
          </section>
        );
      })}
      {allCompletedHref && (
        <Link
          href={allCompletedHref}
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center self-start px-2 text-sm underline-offset-4 hover:underline"
        >
          Ver todas las completadas
        </Link>
      )}
    </div>
  );
}
