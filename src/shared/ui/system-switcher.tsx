'use client';

import { useId, type ToggleEvent } from 'react';
import { cn } from './utils';

/** Servidor donde están publicados los sistemas (la misma dirección que usa el panel del homelab). */
const HOMELAB = 'http://100.80.36.107';

/** Mismos sistemas propios que el panel del homelab. Si cambias uno, cámbialo también en las demás apps. */
const SYSTEMS = [
  {
    code: 'tareas',
    name: 'Mis Tareas',
    port: 3300,
    color: '#2563eb',
    path: 'M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9',
  },
  {
    code: 'notas',
    name: 'Notas',
    port: 3700,
    color: '#b45309',
    path: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  },
  {
    code: 'proyectos',
    name: 'Proyectos',
    port: 3500,
    color: '#7c3aed',
    path: 'M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18',
  },
  {
    code: 'tarjetas',
    name: 'Tarjetas',
    port: 3800,
    color: '#be185d',
    path: 'M8 7h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM3 15V6a2 2 0 0 1 2-2h11',
  },
  {
    code: 'fittrack',
    name: 'FitTrack',
    port: 3200,
    color: '#5b3df5',
    path: 'M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11',
  },
  {
    code: 'finanzas',
    name: 'Finanzas',
    port: 3400,
    color: '#15803d',
    path: 'M4 6h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v3M17 13h.01',
  },
  {
    code: 'seguridad',
    name: 'Seguridad',
    port: 5190,
    color: '#0f766e',
    path: 'M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4',
  },
  {
    code: 'pedidos',
    name: 'Pedidos',
    port: 3100,
    color: '#c2410c',
    path: 'M3 4h2l2.5 11h10.5l2-8H6M9 20h.01M17 20h.01',
  },
  {
    code: 'homelab',
    name: 'Homelab',
    port: 3000,
    color: '#475569',
    path: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7',
  },
];

/** Sistema en el que vive esta copia del menú: se muestra marcado. */
const CURRENT = 'tareas';

const WIDTH = 288;
const GAP = 8;

/** Coloca el panel junto al botón, hacia el lado con espacio y sin salirse de la pantalla. */
function place(button: Element, panel: HTMLElement) {
  const r = button.getBoundingClientRect();
  const max = document.documentElement.clientWidth - WIDTH - GAP;
  panel.style.left = `${Math.max(GAP, Math.min(r.right - WIDTH, max))}px`;
  const above = r.top > window.innerHeight / 2;
  panel.style.top = above ? 'auto' : `${r.bottom + GAP}px`;
  panel.style.bottom = above ? `${window.innerHeight - r.top + GAP}px` : 'auto';
}

/** Botón discreto que abre un menú para saltar a otro sistema sin pasar por el homelab. */
export function SystemSwitcher({
  className,
  withLabel = false,
}: {
  className?: string;
  withLabel?: boolean;
}) {
  const id = useId();

  function handleToggle(e: ToggleEvent<HTMLDivElement>) {
    const button = document.querySelector(`[popovertarget="${id}"]`);
    if (e.newState === 'open' && button) place(button, e.currentTarget);
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Cambiar de sistema"
        title="Cambiar de sistema"
        className={cn(
          'text-muted-foreground hover:bg-secondary hover:text-foreground inline-flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors',
          className,
        )}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden>
          {[5, 12, 19].flatMap((y) =>
            [5, 12, 19].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2} />),
          )}
        </svg>
        {withLabel && 'Sistemas'}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Cambiar de sistema"
        onBeforeToggle={handleToggle}
        style={{ width: WIDTH }}
        className="bg-popover text-popover-foreground fixed inset-auto m-0 rounded-2xl border p-2 shadow-xl"
      >
        <ul className="grid grid-cols-3 gap-1">
          {SYSTEMS.map((s) => (
            <li key={s.code}>
              <a
                href={`${HOMELAB}:${s.port}`}
                aria-current={s.code === CURRENT ? 'page' : undefined}
                className="hover:bg-secondary aria-[current=page]:bg-secondary flex flex-col items-center gap-1.5 rounded-xl px-1 py-3 text-xs font-medium transition-colors"
              >
                <span
                  className="flex size-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: s.color }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-5"
                    aria-hidden
                  >
                    <path d={s.path} />
                  </svg>
                </span>
                {s.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
