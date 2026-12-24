'use client';

import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, MinusIcon } from 'lucide-react';
import Link from 'next/link';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import { Button } from '@/shared/ui/components/button';
import { cn } from '@/shared/ui/utils';
import type { HabitsWeek, HabitWeekDay, HabitWeekRow } from '../application/get-habits-week';
import {
  dayLabel,
  dayOfMonth,
  streakLabel,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  weekdayOf,
  weekRangeLabel,
} from './labels';

type WeekGridProps = {
  week: HabitsWeek;
  /** Hábitos activos, con los días ya actualizados de forma optimista. */
  habits: HabitWeekRow[];
  onToggle: (habit: HabitWeekRow, date: CalendarDate, done: boolean) => void;
  onOpen: (habit: HabitWeekRow) => void;
};

const weekHref = (date: CalendarDate | null) => (date ? `/habitos?semana=${date}` : '/habitos');

export function WeekGrid({ week, habits, onToggle, onOpen }: WeekGridProps) {
  const range = weekRangeLabel(week.days[0]!, week.days[6]!);
  const counted = habits
    .flatMap((h) => h.days)
    .filter((d) => d.state === 'done' || d.state === 'pending');
  const done = counted.filter((d) => d.state === 'done').length;

  return (
    <section aria-labelledby="semana-titulo">
      <div className="mb-2 flex items-center gap-1">
        <h2 id="semana-titulo" className="text-lg font-semibold">
          Semana
        </h2>
        <p className="text-muted-foreground ml-2 text-sm tabular-nums">{range}</p>
        <div className="ml-auto flex items-center">
          {!week.isCurrentWeek && (
            <Button asChild variant="ghost" className="h-11 px-3 text-sm md:h-9">
              <Link href={weekHref(null)} scroll={false}>
                Esta semana
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="size-11 md:size-9">
            <Link href={weekHref(week.previousWeek)} scroll={false} aria-label="Semana anterior">
              <ChevronLeftIcon className="size-5" aria-hidden />
            </Link>
          </Button>
          {week.nextWeek ? (
            <Button asChild variant="ghost" className="size-11 md:size-9">
              <Link href={weekHref(week.nextWeek)} scroll={false} aria-label="Semana siguiente">
                <ChevronRightIcon className="size-5" aria-hidden />
              </Link>
            </Button>
          ) : (
            <Button
              variant="ghost"
              className="size-11 md:size-9"
              disabled
              aria-label="Semana siguiente"
            >
              <ChevronRightIcon className="size-5" aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <table className="w-full table-fixed border-collapse md:table-auto">
        <caption className="sr-only">Hábitos de la semana del {range}</caption>
        <thead>
          <tr>
            <th scope="col" className="hidden pb-1 text-left text-xs font-medium md:table-cell">
              <span className="text-muted-foreground">Hábito</span>
            </th>
            {week.days.map((date) => {
              const isToday = date === week.today;
              return (
                <th
                  key={date}
                  scope="col"
                  aria-current={isToday ? 'date' : undefined}
                  className="pb-1 text-center text-xs font-medium md:w-14"
                >
                  <span
                    className={cn(
                      'inline-flex flex-col items-center rounded-md px-1.5 py-0.5 leading-tight',
                      isToday ? 'bg-primary/10 text-primary' : 'text-muted-foreground',
                    )}
                  >
                    <abbr title={WEEKDAY_LONG[weekdayOf(date)]} className="no-underline">
                      {WEEKDAY_SHORT[weekdayOf(date)]}
                    </abbr>
                    <span className="tabular-nums">{dayOfMonth(date)}</span>
                  </span>
                </th>
              );
            })}
            <th
              scope="col"
              className="hidden pb-1 text-right text-xs font-medium md:table-cell md:w-20"
            >
              <span className="text-muted-foreground">Hechos</span>
            </th>
          </tr>
        </thead>
        {habits.map((habit) => {
          const total = totals(habit.days);
          return (
            <tbody key={habit.id} className="border-t">
              {/* Móvil: el nombre va en su propia línea, encima de los días */}
              <tr className="md:hidden">
                <td colSpan={7} className="pt-1.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpen(habit)}
                      className="press-surface -mx-1 min-h-11 min-w-0 flex-1 truncate rounded-md px-1 text-left text-[15px] font-medium"
                    >
                      {habit.name}
                    </button>
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                      {habit.streak > 0 && <>{streakLabel(habit.streak)} · </>}
                      {total.done}/{total.scheduled}
                    </span>
                  </div>
                </td>
              </tr>
              <tr>
                <th scope="row" className="hidden py-1.5 pr-3 text-left font-normal md:table-cell">
                  <button
                    type="button"
                    onClick={() => onOpen(habit)}
                    className="press-surface hover:bg-accent/50 -mx-2 flex min-h-11 w-[calc(100%+1rem)] flex-col justify-center rounded-md px-2 text-left"
                  >
                    <span className="text-[15px] leading-snug font-medium break-words">
                      {habit.name}
                    </span>
                    {habit.streak > 0 && (
                      <span className="text-muted-foreground text-xs">
                        {streakLabel(habit.streak)}
                      </span>
                    )}
                  </button>
                </th>
                {habit.days.map((day) => (
                  <td key={day.date} className="pb-2 text-center md:py-1.5">
                    <DayCell
                      habit={habit}
                      day={day}
                      isPast={day.date < week.today}
                      onToggle={onToggle}
                    />
                  </td>
                ))}
                <td className="text-muted-foreground hidden text-right text-sm tabular-nums md:table-cell">
                  {total.done}/{total.scheduled}
                </td>
              </tr>
            </tbody>
          );
        })}
      </table>

      <p className="text-muted-foreground mt-3 border-t pt-3 text-sm">
        {counted.length === 0 ? (
          'Nada programado todavía esta semana.'
        ) : (
          <>
            {week.isCurrentWeek ? 'En lo que va de la semana' : 'Esa semana'}:{' '}
            <span className="text-foreground font-medium tabular-nums">
              {done} de {counted.length}
            </span>{' '}
            ({Math.round((done / counted.length) * 100)} %)
          </>
        )}
      </p>
    </section>
  );
}

/** Cumplidos sobre programados, contando solo hasta hoy. */
function totals(days: HabitWeekDay[]) {
  const scheduled = days.filter((d) => d.state === 'done' || d.state === 'pending').length;
  return { done: days.filter((d) => d.state === 'done').length, scheduled };
}

function DayCell({
  habit,
  day,
  isPast,
  onToggle,
}: {
  habit: HabitWeekRow;
  day: HabitWeekDay;
  isPast: boolean;
  onToggle: WeekGridProps['onToggle'];
}) {
  const label = `${habit.name}, ${dayLabel(day.date)}`;
  // A 320 px no caben 7 × 44 px: solo ahí bajan a 40 px
  const size = 'size-10 min-[360px]:size-11';

  if (day.state === 'off' || day.state === 'future') {
    return (
      <span className={cn('inline-flex items-center justify-center', size)}>
        {day.state === 'off' ? (
          <MinusIcon className="text-muted-foreground/50 size-4" aria-hidden />
        ) : (
          <span aria-hidden className="border-border size-7 rounded-full border border-dashed" />
        )}
        <span className="sr-only">
          {label}: {day.state === 'off' ? 'no toca' : 'todavía no llega'}
        </span>
      </span>
    );
  }

  const isDone = day.state === 'done';
  return (
    <button
      type="button"
      aria-pressed={isDone}
      aria-label={label}
      title={label}
      onClick={() => onToggle(habit, day.date, !isDone)}
      className={cn(
        'pressable focus-visible:ring-ring inline-flex items-center justify-center rounded-full outline-none focus-visible:ring-2',
        size,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-full transition-colors duration-150',
          isDone
            ? 'bg-primary text-primary-foreground'
            : cn('border-2', isPast ? 'border-input/70' : 'border-input hover:border-primary'),
        )}
      >
        {isDone && <CheckIcon className="size-4" strokeWidth={3} />}
      </span>
    </button>
  );
}
