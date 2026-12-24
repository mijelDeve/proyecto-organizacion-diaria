'use client';

import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import { AppShell, fabClassName } from '@/shared/ui/app-shell';
import { Button } from '@/shared/ui/components/button';
import type { HabitsWeek, HabitWeekRow } from '../application/get-habits-week';
import type { HabitView } from '../application/habit-view';
import type { HabitDayState } from '../domain/habit-schedule';
import { setHabitCheckAction } from '../infrastructure/next/habit.actions';
import { HabitFormSheet, type HabitFormTarget } from './habit-form';
import { HabitsTabs } from './habits-tabs';
import { scheduleLabel } from './labels';
import { TodayList } from './today-list';
import { WeekGrid } from './week-grid';

/** Un atajo no se dispara mientras se escribe en un campo. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

const OPEN_OVERLAY =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]';

const key = (habitId: string, date: CalendarDate) => `${habitId}|${date}`;

export function HabitsScreen({ week }: { week: HabitsWeek }) {
  const router = useRouter();
  const [target, setTarget] = useState<HabitFormTarget | null>(null);
  const [, startTransition] = useTransition();

  // Marcar: actualización optimista; si falla, se revierte sola al terminar la transición.
  const [overrides, override] = useOptimistic(
    new Map<string, boolean>(),
    (current, change: { key: string; done: boolean }) =>
      new Map(current).set(change.key, change.done),
  );
  const apply = (habitId: string, date: CalendarDate, state: HabitDayState): HabitDayState => {
    if (state !== 'done' && state !== 'pending') return state;
    const done = overrides.get(key(habitId, date));
    return done === undefined ? state : done ? 'done' : 'pending';
  };
  const habits = week.habits.map((habit) => ({
    ...habit,
    today: apply(habit.id, week.today, habit.today),
    days: habit.days.map((day) => ({ ...day, state: apply(habit.id, day.date, day.state) })),
  }));
  const todayHabits = habits.filter((h) => h.today === 'done' || h.today === 'pending');

  function toggle(habit: HabitWeekRow, date: CalendarDate, done: boolean) {
    startTransition(async () => {
      override({ key: key(habit.id, date), done });
      const result = await setHabitCheckAction(habit.id, date, done);
      if (!result.ok) toast.error(result.error);
    });
  }

  const openCreate = () => setTarget({ mode: 'create' });

  // `/habitos?nuevo=1` (desde la pantalla de progreso) abre el formulario de creación
  const searchParams = useSearchParams();
  const wantsNew = searchParams.get('nuevo') === '1';
  useEffect(() => {
    if (!wantsNew) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('nuevo');
    const query = params.toString();
    router.replace(query ? `/habitos?${query}` : '/habitos', { scroll: false });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre el formulario una sola vez al llegar
    setTarget({ mode: 'create' });
  }, [wantsNew, searchParams, router]);
  const openEdit = (habit: HabitView) => setTarget({ mode: 'edit', habit });

  // «Hoy» se calcula en el servidor: al volver a la pestaña (quizá otro día) se vuelve a pedir
  const paused = target !== null;
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  });
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible' || pausedRef.current) return;
      if (document.querySelector(OPEN_OVERLAY)) return;
      router.refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  // Atajo: N para nuevo hábito
  const openCreateRef = useRef(openCreate);
  useEffect(() => {
    openCreateRef.current = openCreate;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector(OPEN_OVERLAY)) return;
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        openCreateRef.current();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const empty = week.habits.length === 0;

  return (
    <AppShell
      current="habits"
      primaryAction={
        <Button onClick={openCreate} className="h-9">
          <PlusIcon aria-hidden />
          Nuevo hábito
          <kbd className="bg-primary-foreground/20 ml-1 rounded px-1.5 font-mono text-[11px]">
            N
          </kbd>
        </Button>
      }
      fabAction={
        <button
          type="button"
          onClick={openCreate}
          className={fabClassName}
          aria-label="Nuevo hábito"
        >
          <PlusIcon className="size-6" aria-hidden />
        </button>
      }
    >
      <main className="mx-auto w-full max-w-[800px] px-4 pt-4 pb-8 md:px-6 md:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Hábitos</h1>
          <HabitsTabs current="tracking" />
        </div>

        {empty ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
            <p className="text-muted-foreground">
              {week.paused.length > 0
                ? 'Todos tus hábitos están pausados.'
                : 'Aún no tienes hábitos.'}
            </p>
            <Button onClick={openCreate} className="h-11">
              <PlusIcon aria-hidden />
              Crear hábito
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            <TodayList
              habits={todayHabits}
              onToggle={(habit, done) => toggle(habit, week.today, done)}
              onOpen={openEdit}
            />
            <WeekGrid week={week} habits={habits} onToggle={toggle} onOpen={openEdit} />
          </div>
        )}

        {week.paused.length > 0 && (
          <details className="group mt-10">
            <summary className="text-muted-foreground hover:text-foreground flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <ChevronRightIcon
                className="size-4 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
                aria-hidden
              />
              Pausados ({week.paused.length})
            </summary>
            <ul className="bg-card mt-1 divide-y rounded-xl border">
              {week.paused.map((habit) => (
                <li key={habit.id}>
                  <button
                    type="button"
                    onClick={() => openEdit(habit)}
                    className="hover:bg-accent/50 press-surface flex min-h-14 w-full items-center gap-3 px-4 text-left first:rounded-t-xl last:rounded-b-xl"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{habit.name}</span>
                    <span className="text-muted-foreground text-sm">
                      {scheduleLabel(habit.weekdays)}
                    </span>
                    <ChevronRightIcon className="text-muted-foreground size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>

      <HabitFormSheet
        target={target}
        order={week.habits.map((h) => h.id)}
        onClose={() => setTarget(null)}
      />
    </AppShell>
  );
}
