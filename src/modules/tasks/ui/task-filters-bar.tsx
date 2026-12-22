'use client';

import { CalendarIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type RefObject } from 'react';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import { Button } from '@/shared/ui/components/button';
import { ResponsiveSheet } from '@/shared/ui/responsive-sheet';
import { cn, openDatePicker } from '@/shared/ui/utils';
import type { ExternalSource } from '../domain/task-repository';
import { TASK_PRIORITIES, type TaskPriority } from '../domain/task-priority';
import { formatDay, PRIORITY_LABELS } from './labels';
import { DATE_OPTIONS, filtersToQuery, hasPanelFilters, type TaskFilters } from './task-filters';
import type { CategoryOption } from './types';

/** Valor de cada opción del filtro de origen: el origen y, si hay, el grupo. */
const originValue = (source: string, group?: string) => JSON.stringify([source, group ?? null]);

function parseOrigin(value: string): { source?: string; sourceGroup?: string } {
  if (!value) return {};
  const [source, group] = JSON.parse(value) as [string, string | null];
  return { source, sourceGroup: group ?? undefined };
}

type TaskFiltersBarProps = {
  filters: TaskFilters;
  categories: CategoryOption[];
  sources: ExternalSource[];
  today: CalendarDate;
  searchInputRef: RefObject<HTMLInputElement | null>;
  /** Móvil: la búsqueda está desplegada. */
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean) => void;
  /** Móvil: panel de filtros (categoría, prioridad y origen). El botón vive en la cabecera. */
  panelOpen: boolean;
  onPanelOpenChange: (open: boolean) => void;
};

const href = (filters: TaskFilters) => `/${filtersToQuery(filters)}`;

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap pressable',
    'max-md:h-11',
    active
      ? 'border-foreground bg-foreground text-background font-medium'
      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  );

const selectClass =
  'border-input bg-background focus-visible:ring-ring/50 h-11 w-full rounded-md border px-3 text-base focus-visible:ring-[3px] md:h-9 md:w-auto md:text-sm';

export function TaskFiltersBar({
  filters,
  categories,
  sources,
  today,
  searchInputRef,
  searchOpen,
  onSearchOpenChange,
  panelOpen,
  onPanelOpenChange: setPanelOpen,
}: TaskFiltersBarProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const go = (next: TaskFilters) =>
    startTransition(() => router.replace(href(next), { scroll: false }));

  const panelActive = hasPanelFilters(filters);
  const searchVisible = searchOpen || Boolean(filters.q);
  const pickedDate = filters.date.kind === 'date' ? filters.date.date : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {/* Chips de fecha: desplazamiento horizontal en móvil */}
        <nav
          aria-label="Filtrar por fecha"
          className="-mx-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {DATE_OPTIONS.map((option) => {
            const active = filters.date.kind === option.kind;
            return (
              <Link
                key={option.kind}
                href={href({ ...filters, date: { kind: option.kind }, allCompleted: false })}
                replace
                scroll={false}
                aria-current={active ? 'page' : undefined}
                className={chipClass(active)}
              >
                {option.label}
              </Link>
            );
          })}
          <label
            className={cn(
              chipClass(pickedDate !== null),
              'has-focus-visible:ring-ring relative has-focus-visible:ring-2',
            )}
          >
            <CalendarIcon className="size-4" aria-hidden />
            <span className="pointer-events-none">
              {pickedDate ? formatDay(pickedDate, today) : 'Fecha'}
            </span>
            <input
              type="date"
              aria-label="Ver una fecha concreta"
              onClick={(e) => openDatePicker(e.currentTarget)}
              value={pickedDate ?? ''}
              onChange={(e) =>
                go({
                  ...filters,
                  date: e.target.value ? { kind: 'date', date: e.target.value } : { kind: 'today' },
                })
              }
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </nav>
      </div>

      <div className={cn('items-center gap-2 md:flex', searchVisible ? 'flex' : 'hidden')}>
        <SearchField
          initial={filters.q ?? ''}
          inputRef={searchInputRef}
          visible={searchVisible}
          onSearch={(q) => go({ ...filters, q: q || undefined })}
          onClose={() => {
            onSearchOpenChange(false);
            if (filters.q) go({ ...filters, q: undefined });
          }}
        />

        {/* Escritorio: filtros en línea */}
        <div className="hidden items-center gap-2 md:flex">
          <FilterSelects
            filters={filters}
            categories={categories}
            sources={sources}
            onChange={go}
          />
        </div>
      </div>

      <ResponsiveSheet
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title="Filtros"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              disabled={!panelActive}
              onClick={() =>
                go({
                  ...filters,
                  categoryId: undefined,
                  priority: undefined,
                  source: undefined,
                  sourceGroup: undefined,
                })
              }
            >
              Limpiar filtros
            </Button>
            <Button type="button" className="ml-auto h-11" onClick={() => setPanelOpen(false)}>
              Listo
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <FilterSelects
            filters={filters}
            categories={categories}
            sources={sources}
            onChange={go}
            labelled
          />
        </div>
      </ResponsiveSheet>
    </div>
  );
}

function FilterSelects({
  filters,
  categories,
  sources,
  onChange,
  labelled = false,
}: {
  filters: TaskFilters;
  categories: CategoryOption[];
  sources: ExternalSource[];
  onChange: (next: TaskFilters) => void;
  labelled?: boolean;
}) {
  const id = useId();
  const field = (name: string, label: string, select: React.ReactNode) => (
    <div className={labelled ? 'flex flex-col gap-1.5' : 'contents'}>
      <label htmlFor={`${id}-${name}`} className={labelled ? 'text-sm font-medium' : 'sr-only'}>
        {label}
      </label>
      {select}
    </div>
  );

  return (
    <>
      {field(
        'category',
        'Categoría',
        <select
          id={`${id}-category`}
          value={filters.categoryId ?? ''}
          onChange={(e) => onChange({ ...filters, categoryId: e.target.value || undefined })}
          className={selectClass}
        >
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>,
      )}
      {field(
        'priority',
        'Prioridad',
        <select
          id={`${id}-priority`}
          value={filters.priority ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              priority: (e.target.value || undefined) as TaskPriority | undefined,
            })
          }
          className={selectClass}
        >
          <option value="">Todas las prioridades</option>
          {[...TASK_PRIORITIES].reverse().map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>,
      )}
      {/* El filtro de origen solo aparece si existe alguna tarea que no sea manual */}
      {(sources.length > 0 || filters.source) &&
        field(
          'source',
          'Origen',
          <select
            id={`${id}-source`}
            value={filters.source ? originValue(filters.source, filters.sourceGroup) : ''}
            onChange={(e) => onChange({ ...filters, ...parseOrigin(e.target.value) })}
            className={selectClass}
          >
            <option value="">Todos los orígenes</option>
            <option value={originValue('manual')}>Manual</option>
            {sources.map(({ source, groups }) =>
              groups.length === 0 ? (
                <option key={source} value={originValue(source)}>
                  {source}
                </option>
              ) : (
                // Cada grupo (por ejemplo, cada proyecto) se puede elegir por separado
                <optgroup key={source} label={source}>
                  <option value={originValue(source)}>Todo {source}</option>
                  {groups.map((group) => (
                    <option key={group} value={originValue(source, group)}>
                      {group}
                    </option>
                  ))}
                </optgroup>
              ),
            )}
          </select>,
        )}
    </>
  );
}

function SearchField({
  initial,
  inputRef,
  visible,
  onSearch,
  onClose,
}: {
  initial: string;
  inputRef: RefObject<HTMLInputElement | null>;
  visible: boolean;
  onSearch: (q: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  // Si la URL cambia desde fuera (p. ej. al limpiar), se sincroniza sin remontar el campo ni perder el foco
  const [previousInitial, setPreviousInitial] = useState(initial);
  if (initial !== previousInitial) {
    setPreviousInitial(initial);
    if (initial !== value.trim()) setValue(initial);
  }
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  useEffect(() => {
    if (value.trim() === initial) return;
    const timer = setTimeout(() => onSearchRef.current(value.trim()), 300);
    return () => clearTimeout(timer);
  }, [value, initial]);

  return (
    <div
      role="search"
      className={cn('relative min-w-0 flex-1 md:block md:max-w-xs', !visible && 'hidden')}
    >
      <SearchIcon
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setValue('');
            onClose();
            e.currentTarget.blur();
          }
        }}
        placeholder="Buscar por título"
        aria-label="Buscar por título"
        className="border-input bg-background focus-visible:ring-ring/50 h-11 w-full rounded-md border pr-10 pl-9 text-base outline-none focus-visible:ring-[3px] md:h-9 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue('');
            onClose();
          }}
          aria-label="Borrar búsqueda"
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center md:size-9"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
}

/** Móvil: botón que abre el panel de filtros, con indicador si hay alguno activo. */
export function FiltersPanelButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="relative size-11 md:hidden"
      onClick={onClick}
      aria-label={active ? 'Filtros (hay filtros activos)' : 'Filtros'}
    >
      <SlidersHorizontalIcon className="size-5" aria-hidden />
      {active && (
        <span className="bg-primary ring-background absolute top-2 right-2 size-2.5 rounded-full ring-2" />
      )}
    </Button>
  );
}
