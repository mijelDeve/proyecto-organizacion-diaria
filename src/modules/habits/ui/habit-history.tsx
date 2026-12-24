import { cn } from '@/shared/ui/utils';
import type { HabitProgress, HistoryState } from '../application/get-habits-progress';
import { HISTORY_WEEKS, rate } from '../domain/habit-stats';
import { dayLabel, percent, shortDate, streakLabel } from './labels';

const CELL: Record<HistoryState, string> = {
  done: 'bg-primary',
  missed: 'bg-input/70',
  pending: 'ring-primary ring-2 ring-inset',
  off: 'border-border border border-dashed',
  future: '',
};

const STATE_LABEL: Record<HistoryState, string> = {
  done: 'hecho',
  missed: 'no hecho',
  pending: 'pendiente',
  off: 'no toca',
  future: '',
};

/** Tarjeta de un hábito: cifras del periodo y un mapa de sus últimas semanas. */
export function HabitHistory({ habit }: { habit: HabitProgress }) {
  const cells = habit.history.flat().filter((d) => d.state === 'done' || d.state === 'missed');
  const doneCells = cells.filter((d) => d.state === 'done').length;
  const firstWeek = habit.history[0]?.[0]?.date;

  return (
    <article className="bg-card rounded-xl border p-4" aria-labelledby={`progreso-${habit.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 id={`progreso-${habit.id}`} className="min-w-0 text-[15px] font-medium break-words">
          {habit.name}
        </h3>
        <p className="shrink-0 text-right">
          <span className="block text-lg leading-tight font-semibold tabular-nums">
            {percent(rate(habit.tally))}
          </span>
          <span className="text-muted-foreground text-xs tabular-nums">
            {habit.tally.done} de {habit.tally.scheduled}
          </span>
        </p>
      </div>
      <p className="text-muted-foreground mt-1 text-xs">
        Racha actual: {habit.streak > 0 ? streakLabel(habit.streak) : 'ninguna'} · Mejor:{' '}
        {habit.bestStreak > 0 ? streakLabel(habit.bestStreak) : '—'}
      </p>

      <div
        role="img"
        aria-label={`Últimas ${HISTORY_WEEKS} semanas de ${habit.name}: ${doneCells} de ${cells.length} días hechos.`}
        className="mt-3 grid max-w-[296px] grid-flow-col grid-rows-7 gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${HISTORY_WEEKS}, minmax(0, 1fr))` }}
      >
        {habit.history.flat().map((day) => (
          <span
            key={day.date}
            title={
              day.state === 'future'
                ? undefined
                : `${dayLabel(day.date)}: ${STATE_LABEL[day.state]}`
            }
            className={cn('aspect-square w-full rounded-[4px]', CELL[day.state])}
          />
        ))}
      </div>
      <p
        className="text-muted-foreground mt-1.5 flex max-w-[296px] justify-between text-[11px]"
        aria-hidden
      >
        <span>{firstWeek && shortDate(firstWeek)}</span>
        <span>Hoy</span>
      </p>
    </article>
  );
}

/** Leyenda común de los mapas, para no repetirla en cada tarjeta. */
export function HistoryLegend() {
  const items: HistoryState[] = ['done', 'missed', 'pending', 'off'];
  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {items.map((state) => (
        <li key={state} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn('inline-block size-3 rounded-[3px]', CELL[state])} />
          <span className="first-letter:uppercase">{STATE_LABEL[state]}</span>
        </li>
      ))}
    </ul>
  );
}
