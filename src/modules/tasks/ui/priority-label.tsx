import { ChevronDownIcon, ChevronsUpIcon, EqualIcon } from 'lucide-react';
import { cn } from '@/shared/ui/utils';
import type { TaskPriority } from '../domain/task-priority';
import { PRIORITY_LABELS } from './labels';

export const PRIORITY_ICONS = { high: ChevronsUpIcon, medium: EqualIcon, low: ChevronDownIcon };

/** Prioridad con icono y texto, nunca solo color. La media se muestra discreta. */
export function PriorityLabel({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const Icon = PRIORITY_ICONS[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1',
        priority === 'high' && 'text-primary font-medium',
        priority === 'medium' && 'opacity-80',
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span>
        <span className="sr-only">Prioridad </span>
        {PRIORITY_LABELS[priority]}
      </span>
    </span>
  );
}
