import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { AppShell, fabClassName } from '@/shared/ui/app-shell';
import { Button } from '@/shared/ui/components/button';
import { cn } from '@/shared/ui/utils';
import type { HabitsProgress } from '../application/get-habits-progress';
import { PROGRESS_RANGES, rate } from '../domain/habit-stats';
import { HabitHistory, HistoryLegend } from './habit-history';
import { HabitsTabs } from './habits-tabs';
import { percent, RANGE_LABELS, shortDate, streakLabel } from './labels';
import { WeekdayBars } from './weekday-bars';
import { WeeklyTrend } from './weekly-trend';

const NEW_HABIT_HREF = '/habitos?nuevo=1';

/** «6 puntos más que los 30 días anteriores». */
function comparison(progress: HabitsProgress): string {
  const now = rate(progress.tally);
  const before = rate(progress.previousTally);
  const period = `${progress.range === 365 ? 'los 12 meses' : progress.range === 90 ? 'los 3 meses' : 'los 30 días'} anteriores`;
  if (now === null) return 'Aún no hay días que contar.';
  if (before === null) return `Sin datos de ${period}.`;
  const points = Math.round(now * 100) - Math.round(before * 100);
  if (points === 0) return `Igual que ${period}.`;
  const amount = Math.abs(points) === 1 ? '1 punto' : `${Math.abs(points)} puntos`;
  return `${amount} ${points > 0 ? 'más' : 'menos'} que ${period}.`;
}

export function ProgressScreen({ progress }: { progress: HabitsProgress }) {
  const best = progress.habits.reduce<HabitsProgress['habits'][number] | null>(
    (top, h) => (h.streak > (top?.streak ?? 0) ? h : top),
    null,
  );

  return (
    <AppShell
      current="habits"
      primaryAction={
        <Button asChild className="h-9">
          <Link href={NEW_HABIT_HREF}>
            <PlusIcon aria-hidden />
            Nuevo hábito
          </Link>
        </Button>
      }
      fabAction={
        <Link href={NEW_HABIT_HREF} className={fabClassName} aria-label="Nuevo hábito">
          <PlusIcon className="size-6" aria-hidden />
        </Link>
      }
    >
      <main className="mx-auto w-full max-w-[800px] px-4 pt-4 pb-8 md:px-6 md:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Hábitos</h1>
          <HabitsTabs current="progress" />
        </div>

        {progress.habits.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
            <p className="text-muted-foreground">
              Cuando tengas hábitos activos, aquí verás cómo vas.
            </p>
            <Button asChild className="h-11">
              <Link href={NEW_HABIT_HREF}>
                <PlusIcon aria-hidden />
                Crear hábito
              </Link>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            <nav aria-label="Periodo" className="flex flex-wrap items-center gap-2">
              {PROGRESS_RANGES.map((range) => (
                <Link
                  key={range}
                  href={range === 30 ? '/habitos/progreso' : `/habitos/progreso?rango=${range}`}
                  aria-current={progress.range === range ? 'page' : undefined}
                  scroll={false}
                  className={cn(
                    'pressable inline-flex min-h-11 items-center rounded-full border px-4 text-sm md:min-h-9',
                    progress.range === range
                      ? 'bg-foreground text-background border-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {RANGE_LABELS[range]}
                </Link>
              ))}
              <span className="text-muted-foreground text-xs">
                Desde el {shortDate(progress.from)}
              </span>
            </nav>

            <section
              aria-label="Resumen del periodo"
              className="grid grid-cols-2 gap-3 md:grid-cols-3"
            >
              <div className="bg-card col-span-2 rounded-xl border p-4 md:col-span-1">
                <h2 className="text-muted-foreground text-sm">Cumplimiento</h2>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                  {percent(rate(progress.tally))}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {progress.tally.done} de {progress.tally.scheduled} días · {comparison(progress)}
                </p>
              </div>
              <div className="bg-card rounded-xl border p-4">
                <h2 className="text-muted-foreground text-sm">Días perfectos</h2>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                  {progress.perfectDays}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  De {progress.countedDays} {progress.countedDays === 1 ? 'día' : 'días'} con algo
                  que hacer, cumpliste todo.
                </p>
              </div>
              <div className="bg-card rounded-xl border p-4">
                <h2 className="text-muted-foreground text-sm">Mejor racha ahora</h2>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                  {best ? best.streak : 0}
                </p>
                <p className="text-muted-foreground mt-1 text-xs break-words">
                  {best
                    ? `${streakLabel(best.streak)} con ${best.name}`
                    : 'Marca hoy para empezar una.'}
                </p>
              </div>
            </section>

            <section aria-labelledby="tendencia" className="bg-card rounded-xl border p-4 md:p-5">
              <h2 id="tendencia" className="mb-1 font-semibold">
                Por semana
              </h2>
              <WeeklyTrend key={progress.range} weeks={progress.weeks} />
            </section>

            <section aria-labelledby="por-dia" className="bg-card rounded-xl border p-4 md:p-5">
              <h2 id="por-dia" className="mb-3 font-semibold">
                Por día de la semana
              </h2>
              <WeekdayBars weekdays={progress.weekdays} />
            </section>

            <section aria-labelledby="historial">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="historial" className="font-semibold">
                  Cada hábito
                </h2>
                <HistoryLegend />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {progress.habits.map((habit) => (
                  <HabitHistory key={habit.id} habit={habit} />
                ))}
              </div>
              <p className="text-muted-foreground mt-3 text-xs">
                Las cifras son del periodo elegido; los mapas, de las últimas 13 semanas. Hoy sin
                hacer todavía no cuenta como fallado. Los hábitos pausados no aparecen.
              </p>
            </section>
          </div>
        )}
      </main>
    </AppShell>
  );
}
