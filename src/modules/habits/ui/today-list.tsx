'use client';

import { Checkbox } from '@/shared/ui/components/checkbox';
import { cn } from '@/shared/ui/utils';
import type { HabitWeekRow } from '../application/get-habits-week';
import { scheduleLabel, streakLabel } from './labels';

type TodayListProps = {
  /** Hábitos activos que tocan hoy, con el estado de hoy ya actualizado. */
  habits: HabitWeekRow[];
  onToggle: (habit: HabitWeekRow, done: boolean) => void;
  onOpen: (habit: HabitWeekRow) => void;
};

export function TodayList({ habits, onToggle, onOpen }: TodayListProps) {
  const done = habits.filter((h) => h.today === 'done').length;
  const total = habits.length;

  return (
    <section aria-labelledby="hoy-titulo">
      <div className="mb-2 flex items-baseline gap-3">
        <h2 id="hoy-titulo" className="text-lg font-semibold">
          Hoy
        </h2>
        {total > 0 && (
          <p className="text-muted-foreground text-sm tabular-nums" aria-live="polite">
            {done} de {total} {done === 1 && total === 1 ? 'hecho' : 'hechos'}
          </p>
        )}
      </div>
      {total > 0 && (
        <div className="bg-muted mb-3 h-1.5 overflow-hidden rounded-full" aria-hidden>
          <div
            className="bg-primary h-full origin-left rounded-full transition-transform duration-200 ease-(--ease-snappy) motion-reduce:transition-none"
            style={{ transform: `scaleX(${done / total})` }}
          />
        </div>
      )}

      {total === 0 ? (
        <p className="text-muted-foreground py-4 text-sm">Hoy no toca ningún hábito.</p>
      ) : (
        <ul className="flex flex-col">
          {habits.map((habit) => {
            const isDone = habit.today === 'done';
            return (
              <li
                key={habit.id}
                className="hover:bg-accent/50 flex items-center rounded-lg transition-colors duration-150"
              >
                <label className="pressable flex size-11 shrink-0 cursor-pointer items-center justify-center">
                  <Checkbox
                    checked={isDone}
                    onCheckedChange={(checked) => onToggle(habit, checked === true)}
                    aria-label={
                      isDone
                        ? `Desmarcar «${habit.name}» de hoy`
                        : `Marcar «${habit.name}» como hecho hoy`
                    }
                    className="size-6 rounded-full [&_svg]:size-4"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onOpen(habit)}
                  className="press-surface min-w-0 flex-1 rounded-md py-2.5 pr-3 text-left"
                >
                  <span
                    className={cn(
                      'block text-[15px] leading-snug font-medium break-words',
                      isDone && 'text-muted-foreground',
                    )}
                  >
                    {habit.name}
                  </span>
                  <span className="text-muted-foreground mt-0.5 block text-xs">
                    {habit.streak > 0 ? streakLabel(habit.streak) : scheduleLabel(habit.weekdays)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
