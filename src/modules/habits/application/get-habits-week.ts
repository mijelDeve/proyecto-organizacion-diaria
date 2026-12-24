import { addDays, startOfWeek, type CalendarDate } from '@/shared/domain/calendar-date';
import { today as todayOf } from '@/shared/domain/clock';
import { dayState, streak, type HabitDayState } from '../domain/habit-schedule';
import { calendarOf, toHabitView, type HabitDeps, type HabitView } from './habit-view';

export type HabitWeekDay = { date: CalendarDate; state: HabitDayState };

export type HabitWeekRow = HabitView & {
  /** Los 7 días de la semana mostrada, de lunes a domingo. */
  days: HabitWeekDay[];
  /** Estado de hoy, aunque se muestre otra semana. */
  today: HabitDayState;
  /** Días programados seguidos que se cumplieron hasta hoy. */
  streak: number;
};

export type HabitsWeek = {
  today: CalendarDate;
  /** Lunes de la semana mostrada. */
  weekStart: CalendarDate;
  days: CalendarDate[];
  isCurrentWeek: boolean;
  previousWeek: CalendarDate;
  /** `null` en la semana actual: las siguientes no tienen nada que marcar. */
  nextWeek: CalendarDate | null;
  /** Activos, en su orden. */
  habits: HabitWeekRow[];
  paused: HabitView[];
};

export type GetHabitsWeekInput = { week?: CalendarDate };

export async function getHabitsWeek(
  { habits, clock }: Pick<HabitDeps, 'habits' | 'clock'>,
  { week }: GetHabitsWeekInput = {},
): Promise<HabitsWeek> {
  const today = todayOf(clock);
  const currentWeek = startOfWeek(today);
  // Cualquier día vale para elegir su semana; una semana futura muestra la actual
  const requested = week ? startOfWeek(week) : currentWeek;
  const weekStart = requested > currentWeek ? currentWeek : requested;
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = days[6]!;

  const all = await habits.list();
  const active = all.filter((h) => h.pausedAt === null);
  const calendars = new Map(active.map((h) => [h.id, calendarOf(h, clock)]));

  // La racha puede venir de antes de la semana: se leen los días desde el primer hábito
  const from = [...calendars.values()].reduce(
    (min, c) => (c.startDate < min ? c.startDate : min),
    weekStart,
  );
  const to = weekEnd > today ? weekEnd : today;
  const checks = active.length > 0 ? await habits.checks([...calendars.keys()], from, to) : [];
  const doneByHabit = new Map<string, Set<CalendarDate>>();
  for (const check of checks) {
    const set = doneByHabit.get(check.habitId) ?? new Set<CalendarDate>();
    set.add(check.date);
    doneByHabit.set(check.habitId, set);
  }

  const rows = active.map((habit): HabitWeekRow => {
    const calendar = calendars.get(habit.id)!;
    const done = doneByHabit.get(habit.id) ?? new Set<CalendarDate>();
    return {
      ...toHabitView(habit),
      days: days.map((date) => ({ date, state: dayState(calendar, date, today, done.has(date)) })),
      today: dayState(calendar, today, today, done.has(today)),
      streak: streak(calendar, done, today),
    };
  });

  return {
    today,
    weekStart,
    days,
    isCurrentWeek: weekStart === currentWeek,
    previousWeek: addDays(weekStart, -7),
    nextWeek: weekStart === currentWeek ? null : addDays(weekStart, 7),
    habits: rows,
    paused: all.filter((h) => h.pausedAt !== null).map(toHabitView),
  };
}
