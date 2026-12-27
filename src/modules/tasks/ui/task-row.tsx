'use client';

import { Checkbox } from '@/shared/ui/components/checkbox';
import { cn } from '@/shared/ui/utils';
import type { TaskView } from '../application/task-view';
import { TaskMeta, type DayContext } from './task-meta';
import type { CategoryOption } from './types';

type TaskRowProps = {
  task: TaskView;
  category?: CategoryOption;
  days: DayContext;
  showDate: boolean;
  showPriority: boolean;
  onOpen: (task: TaskView) => void;
  onToggle: (task: TaskView, done: boolean) => void;
};

export function TaskRow({
  task,
  category,
  days,
  showDate,
  showPriority,
  onOpen,
  onToggle,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  return (
    <li className="hover:bg-accent/50 flex items-start rounded-lg transition-colors duration-150">
      <label className="pressable flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <Checkbox
          checked={isDone}
          onCheckedChange={(checked) => onToggle(task, checked === true)}
          aria-label={
            isDone ? `Marcar «${task.title}» como pendiente` : `Completar «${task.title}»`
          }
          className="size-5 rounded-full"
        />
      </label>
      <button
        type="button"
        onClick={() => onOpen(task)}
        className="press-surface min-w-0 flex-1 rounded-md py-2.5 pr-3 text-left"
      >
        <span
          className={cn(
            'block text-[15px] leading-snug font-medium break-words',
            isDone && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </span>
        <TaskMeta
          task={task}
          category={category}
          days={days}
          showDate={showDate}
          showPriority={showPriority}
        />
      </button>
    </li>
  );
}
