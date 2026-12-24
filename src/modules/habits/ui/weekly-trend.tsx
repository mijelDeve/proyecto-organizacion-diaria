'use client';

import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/shared/ui/utils';
import type { HabitsProgress } from '../application/get-habits-progress';
import { rate } from '../domain/habit-stats';
import { percent, shortDate } from './labels';

type Week = HabitsProgress['weeks'][number];

function readout(week: Week): string {
  const value = rate(week);
  if (value === null) return `Semana del ${shortDate(week.weekStart)}: nada programado`;
  return `Semana del ${shortDate(week.weekStart)}: ${percent(value)} (${week.done} de ${week.scheduled})`;
}

/**
 * Cumplimiento por semana. Una sola serie: barras del color de acento sobre una rejilla tenue.
 * Al pasar, tocar o moverse con las flechas, la línea de arriba dice el valor de la semana.
 */
export function WeeklyTrend({ weeks }: { weeks: Week[] }) {
  const lastWithData = weeks.findLastIndex((w) => w.scheduled > 0);
  const [selected, setSelected] = useState(lastWithData === -1 ? weeks.length - 1 : lastWithData);
  const current = weeks[selected];

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      Home: -selected,
      End: weeks.length - 1 - selected,
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setSelected((i) => Math.min(weeks.length - 1, Math.max(0, i + move)));
  }

  return (
    <div>
      <p className="text-muted-foreground mb-3 min-h-5 text-sm tabular-nums" aria-live="polite">
        {current && readout(current)}
      </p>
      <div className="relative">
        {/* Rejilla: 100 %, 50 % y 0 % */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
        >
          {['100 %', '50 %', '0 %'].map((label) => (
            <div key={label} className="border-border/70 relative border-t border-dashed">
              <span className="text-muted-foreground bg-card absolute -top-2 right-0 pl-1 text-[10px] leading-none">
                {label}
              </span>
            </div>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label="Cumplimiento por semana. Usa las flechas para recorrer las semanas."
          onKeyDown={onKeyDown}
          className="focus-visible:ring-ring relative flex h-32 items-end gap-[2px] rounded-sm pr-8 outline-none focus-visible:ring-2"
        >
          {weeks.map((week, index) => {
            const value = rate(week);
            return (
              <button
                key={week.weekStart}
                type="button"
                tabIndex={-1}
                aria-label={readout(week)}
                onPointerEnter={() => setSelected(index)}
                onClick={() => setSelected(index)}
                className="group flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <span
                  aria-hidden
                  className={cn(
                    'block w-full max-w-6 rounded-t-[4px] transition-opacity duration-150',
                    value === null ? 'bg-border h-[2px]' : 'bg-primary',
                    index !== selected && 'opacity-60 group-hover:opacity-100',
                  )}
                  style={value === null ? undefined : { height: `${Math.max(value * 100, 2)}%` }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div
        aria-hidden
        className="text-muted-foreground mt-1.5 flex justify-between pr-8 text-[11px]"
      >
        <span>{weeks[0] && shortDate(weeks[0].weekStart)}</span>
        <span>Esta semana</span>
      </div>

      <details className="mt-3 text-sm">
        <summary className="text-muted-foreground hover:text-foreground inline-flex min-h-11 cursor-pointer items-center md:min-h-0">
          Ver como tabla
        </summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="text-muted-foreground text-xs">
              <th scope="col" className="py-1 font-medium">
                Semana del
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Hechos
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Cumplimiento
              </th>
            </tr>
          </thead>
          <tbody>
            {[...weeks].reverse().map((week) => (
              <tr key={week.weekStart} className="border-t">
                <td className="py-1.5">{shortDate(week.weekStart)}</td>
                <td className="py-1.5 text-right">
                  {week.done} de {week.scheduled}
                </td>
                <td className="py-1.5 text-right">{percent(rate(week))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
