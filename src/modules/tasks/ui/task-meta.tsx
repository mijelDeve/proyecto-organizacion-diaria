import { CalendarIcon, LinkIcon, ListChecksIcon } from 'lucide-react';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import { CategoryDot } from '@/shared/ui/category-dot';
import { cn } from '@/shared/ui/utils';
import type { TaskView } from '../application/task-view';
import { relativeDay } from './labels';
import { PriorityLabel } from './priority-label';
import type { CategoryOption } from './types';

export type DayContext = { today: CalendarDate; tomorrow: CalendarDate; yesterday: CalendarDate };

/** Metadatos de una tarea: más pequeños y tenues que el título. */
export function TaskMeta({
  task,
  category,
  days,
  showDate,
  showPriority = true,
}: {
  task: TaskView;
  category?: CategoryOption;
  days: DayContext;
  showDate: boolean;
  showPriority?: boolean;
}) {
  return (
    <span className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {category && (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <CategoryDot color={category.color} />
          <span className="truncate">{category.name}</span>
        </span>
      )}
      {showPriority && <PriorityLabel priority={task.priority} />}
      {showDate && task.dueDate && (
        <span
          className={cn(
            'inline-flex items-center gap-1',
            task.overdue && 'text-destructive font-medium',
          )}
        >
          <CalendarIcon className="size-3.5" aria-hidden />
          {task.overdue && <span className="sr-only">Vencida:</span>}
          {relativeDay(task.dueDate, days.today, days.tomorrow, days.yesterday)}
        </span>
      )}
      {task.subtasks.length > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums">
          <ListChecksIcon className="size-3.5" aria-hidden />
          <span className="sr-only">Subtareas hechas:</span>
          {task.subtasks.filter((subtask) => subtask.done).length}/{task.subtasks.length}
        </span>
      )}
      {task.source !== 'manual' && (
        <span className="bg-secondary inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px]">
          {task.externalUrl && <LinkIcon className="size-3" aria-hidden />}
          <span className="sr-only">Origen:</span>
          {/* Con grupo (por ejemplo, el proyecto) se muestra solo el grupo: es lo que identifica */}
          <span
            className="max-w-48 truncate"
            title={task.sourceGroup ? `${task.source} · ${task.sourceGroup}` : undefined}
          >
            {task.sourceGroup ?? task.source}
          </span>
        </span>
      )}
    </span>
  );
}
