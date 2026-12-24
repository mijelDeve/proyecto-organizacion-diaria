import { addDays, startOfWeek, weekday, type CalendarDate } from '@/shared/domain/calendar-date';
import { today as todayOf } from '@/shared/domain/clock';
import { WEEK_ORDER, type Weekday } from '../domain/habit';
import { isScheduled, streak } from '../domain/habit-schedule';
import {
  bestStreak,
  emptyTally,
  HISTORY_WEEKS,
  outcome,
  tallyBetween,
  type ProgressRange,
  type Tally,
} from '../domain/habit-stats';
import { calendarOf, type HabitDeps } from './habit-view';

/** Estado de un día en el historial. */
export type HistoryState = 'done' | 'missed' | 'pending' | 'off' | 'future';

export type HabitProgress = {
  id: string;
  name: string;
  /** En el periodo elegido. */
  tally: Tally;
  streak: number;
  bestStreak: number;
  /** `HISTORY_WEEKS` semanas de lunes a domingo, la última es la actual. */
  history: { date: CalendarDate; state: HistoryState }[][];
};

export type HabitsProgress = {
  today: CalendarDate;
  range: ProgressRange;
  from: CalendarDate;
  /** Todos los hábitos activos juntos, en el periodo y en el periodo anterior de igual duración. */
  tally: Tally;
  previousTally: Tally;
  /** Días en que tocaba algo y se cumplió todo, y días en que tocaba algo. */
  perfectDays: number;
  countedDays: number;
  /** Por semana (de lunes a domingo), recortadas al periodo. */
  weeks: (Tally & { weekStart: CalendarDate })[];
  /** Por día de la semana, de lunes a domingo. */
  weekdays: (Tally & { weekday: Weekday })[];
  habits: HabitProgress[];
};

export async function getHabitsProgress(
  { habits, clock }: Pick<HabitDeps, 'habits' | 'clock'>,
  range: ProgressRange,
): Promise<HabitsProgress> {
  const today = todayOf(clock);
  const from = addDays(today, -(range - 1));
  const previousFrom = addDays(from, -range);
  const historyFrom = startOfWeek(addDays(today, -7 * (HISTORY_WEEKS - 1)));

  const active = (await habits.list()).filter((h) => h.pausedAt === null);
  const calendars = active.map((habit) => ({ habit, calendar: calendarOf(habit, clock) }));

  // La mejor racha necesita todo el historial: se lee desde el hábito más antiguo
  const readFrom = calendars.reduce(
    (min, { calendar }) => (calendar.startDate < min ? calendar.startDate : min),
    previousFrom < historyFrom ? previousFrom : historyFrom,
  );
  const checks =
    active.length > 0
      ? await habits.checks(
          active.map((h) => h.id),
          readFrom,
          today,
        )
      : [];
  const doneByHabit = new Map<string, Set<CalendarDate>>();
  for (const check of checks) {
    const set = doneByHabit.get(check.habitId) ?? new Set<CalendarDate>();
    set.add(check.date);
    doneByHabit.set(check.habitId, set);
  }
  const doneOf = (id: string) => doneByHabit.get(id) ?? new Set<CalendarDate>();

  const tally = emptyTally();
  const previousTally = emptyTally();
  const byDate = new Map<CalendarDate, Tally>();
  const byWeek = new Map<CalendarDate, Tally>();
  const byWeekday = new Map<Weekday, Tally>(WEEK_ORDER.map((d) => [d, emptyTally()]));
  for (let day = startOfWeek(from); day <= today; day = addDays(day, 7)) {
    byWeek.set(day, emptyTally());
  }

  const habitRows = calendars.map(({ habit, calendar }): HabitProgress => {
    const done = doneOf(habit.id);
    const own = emptyTally();
    for (let day = from; day <= today; day = addDays(day, 1)) {
      const result = outcome(calendar, day, today, done.has(day));
      if (result === null) continue;
      const hit = result === 'done' ? 1 : 0;
      for (const t of [
        own,
        tally,
        byWeek.get(startOfWeek(day))!,
        byWeekday.get(weekday(day) as Weekday)!,
      ]) {
        t.scheduled += 1;
        t.done += hit;
      }
      const date = byDate.get(day) ?? emptyTally();
      date.scheduled += 1;
      date.done += hit;
      byDate.set(day, date);
    }
    const previous = tallyBetween(calendar, done, previousFrom, addDays(from, -1), today);
    previousTally.scheduled += previous.scheduled;
    previousTally.done += previous.done;

    const history = Array.from({ length: HISTORY_WEEKS }, (_, week) =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(historyFrom, week * 7 + i);
        const result = outcome(calendar, date, today, done.has(date));
        // Hoy sin hacer queda «pendiente»: no cuenta como fallado
        const state: HistoryState =
          date > today
            ? 'future'
            : (result ?? (date === today && isScheduled(calendar, date) ? 'pending' : 'off'));
        return { date, state };
      }),
    );

    return {
      id: habit.id,
      name: habit.name,
      tally: own,
      streak: streak(calendar, done, today),
      bestStreak: bestStreak(calendar, done, today),
      history,
    };
  });

  const counted = [...byDate.values()];
  return {
    today,
    range,
    from,
    tally,
    previousTally,
    perfectDays: counted.filter((t) => t.done === t.scheduled).length,
    countedDays: counted.length,
    weeks: [...byWeek.entries()].map(([weekStart, t]) => ({ weekStart, ...t })),
    weekdays: [...byWeekday.entries()].map(([day, t]) => ({ weekday: day, ...t })),
    habits: habitRows,
  };
}
