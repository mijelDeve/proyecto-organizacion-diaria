import type { HabitsProgress } from '../application/get-habits-progress';
import { rate } from '../domain/habit-stats';
import { percent, WEEKDAY_LONG, WEEKDAY_SHORT } from './labels';

/** Cumplimiento por día de la semana, para ver qué días cuestan más. */
export function WeekdayBars({ weekdays }: { weekdays: HabitsProgress['weekdays'] }) {
  const withData = weekdays.filter((w) => w.scheduled > 0);
  const weakest =
    withData.length >= 2
      ? withData.reduce((low, w) => ((rate(w) ?? 1) < (rate(low) ?? 1) ? w : low))
      : null;
  const strongest =
    withData.length >= 2
      ? withData.reduce((high, w) => ((rate(w) ?? 0) > (rate(high) ?? 0) ? w : high))
      : null;

  return (
    <div>
      {weakest && strongest && rate(weakest) !== rate(strongest) && (
        <p className="text-muted-foreground mb-3 text-sm">
          Te cuesta más el{' '}
          <span className="text-foreground font-medium">{WEEKDAY_LONG[weakest.weekday]}</span> (
          {percent(rate(weakest))}) y te va mejor el{' '}
          <span className="text-foreground font-medium">{WEEKDAY_LONG[strongest.weekday]}</span> (
          {percent(rate(strongest))}).
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {weekdays.map((day) => {
          const value = rate(day);
          return (
            <li key={day.weekday} className="flex items-center gap-3 text-sm">
              <abbr
                title={WEEKDAY_LONG[day.weekday]}
                className="text-muted-foreground w-6 no-underline"
              >
                {WEEKDAY_SHORT[day.weekday]}
              </abbr>
              <span
                className="bg-muted relative h-2 flex-1 overflow-hidden rounded-full"
                aria-hidden
              >
                {value !== null && (
                  <span
                    className="bg-primary absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${Math.max(value * 100, 1)}%` }}
                  />
                )}
              </span>
              <span className="w-12 text-right tabular-nums">{percent(value)}</span>
              <span className="sr-only">
                {WEEKDAY_LONG[day.weekday]}: {day.done} de {day.scheduled}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
