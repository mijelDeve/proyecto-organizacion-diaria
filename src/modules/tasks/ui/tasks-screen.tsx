'use client';

import { PlusIcon, SearchIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { addDays } from '@/shared/domain/calendar-date';
import { AppShell, fabClassName } from '@/shared/ui/app-shell';
import { Button } from '@/shared/ui/components/button';
import { cn } from '@/shared/ui/utils';
import type { TaskBoard } from '../application/list-tasks';
import type { TaskView } from '../application/task-view';
import type { TaskStatus } from '../domain/task-status';
import { setTaskDoneAction } from '../infrastructure/next/task.actions';
import { formatDay } from './labels';
import { FiltersPanelButton, TaskFiltersBar } from './task-filters-bar';
import { defaultDueDate, filtersToQuery, hasPanelFilters, type TaskFilters } from './task-filters';
import { TaskFormSheet, type TaskFormTarget } from './task-form';
import { GroupingSwitch } from './grouping-switch';
import { KanbanBoard } from './kanban-board';
import { regroupTasks } from './regroup-tasks';
import { TaskList } from './task-list';
import { ViewSwitch } from './view-switch';
import type { CategoryOption } from './types';

type TasksScreenProps = {
  board: TaskBoard;
  categories: CategoryOption[];
  filters: TaskFilters;
  /** La tarea de `/?tarea=<id>`, para abrirla al llegar. */
  linkedTask?: TaskView | null;
};

/** Un atajo no se dispara mientras se escribe en un campo. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

const REFRESH_INTERVAL_MS = 60_000;

/** Un diálogo o menú abierto (no uno que se está cerrando con su animación). */
const OPEN_OVERLAY =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]';

const EMPTY_MESSAGES: Record<TaskFilters['date']['kind'], string> = {
  today: 'Nada pendiente para hoy.',
  tomorrow: 'Nada previsto para mañana.',
  upcoming: 'Nada en los próximos 7 días.',
  none: 'No hay tareas sin fecha.',
  all: 'Todavía no tienes tareas.',
  date: 'Nada previsto para ese día.',
};

export function TasksScreen({ board, categories, filters, linkedTask = null }: TasksScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formTarget, setFormTarget] = useState<TaskFormTarget | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const kanban = filters.view === 'kanban';
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [, startTransition] = useTransition();

  const days = useMemo(
    () => ({
      today: board.today,
      tomorrow: addDays(board.today, 1),
      yesterday: addDays(board.today, -1),
    }),
    [board.today],
  );
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Completar: actualización optimista; si falla, se revierte sola al terminar la transición.
  const [statusOverrides, overrideStatus] = useOptimistic(
    new Map<string, TaskStatus>(),
    (current, change: { id: string; status: TaskStatus }) =>
      new Map(current).set(change.id, change.status),
  );
  const withOverrides = (task: TaskView): TaskView => {
    const status = statusOverrides.get(task.id);
    return status ? { ...task, status, overdue: status === 'done' ? false : task.overdue } : task;
  };
  const groups = regroupTasks(board.groups, filters.grouping, categories).map((group) => ({
    ...group,
    tasks: group.tasks.map(withOverrides),
  }));

  function toggle(task: TaskView, done: boolean) {
    startTransition(async () => {
      overrideStatus({ id: task.id, status: done ? 'done' : 'todo' });
      const result = await setTaskDoneAction(task.id, done);
      if (!result.ok) toast.error(result.error);
    });
  }

  const openCreate = () =>
    setFormTarget({
      mode: 'create',
      dueDate: defaultDueDate(filters.date, days.today, days.tomorrow),
    });
  const openEdit = (task: TaskView) => setFormTarget({ mode: 'edit', task });

  const focusSearch = () => {
    setSearchOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  // `/?nueva=1` (desde otras pantallas) abre el formulario de creación
  const wantsNew = searchParams.get('nueva') === '1';
  useEffect(() => {
    if (!wantsNew) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('nueva');
    const query = params.toString();
    router.replace(query ? `/?${query}` : '/', { scroll: false });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre el formulario una sola vez al llegar
    setFormTarget({
      mode: 'create',
      dueDate: defaultDueDate(filters.date, days.today, days.tomorrow),
    });
  }, [wantsNew, searchParams, router, filters.date, days]);

  // `/?tarea=<id>` (desde el calendario) abre esa tarea y limpia la dirección
  const wantsTask = searchParams.has('tarea');
  useEffect(() => {
    if (!wantsTask) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('tarea');
    const query = params.toString();
    router.replace(query ? `/?${query}` : '/', { scroll: false });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre la tarea una sola vez al llegar
    if (linkedTask) setFormTarget({ mode: 'edit', task: linkedTask });
    else toast.error('La tarea no existe o fue eliminada.');
  }, [wantsTask, linkedTask, searchParams, router]);

  // Actualización automática (p. ej. tareas creadas por otros servicios): al recuperar el foco y
  // cada 60 s mientras la página está visible, salvo con un formulario abierto o un arrastre en curso.
  const paused = formTarget !== null || panelOpen || dragging;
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
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  // Atajos: N para nueva tarea y / para buscar
  const shortcuts = useRef({ openCreate, focusSearch });
  useEffect(() => {
    shortcuts.current = { openCreate, focusSearch };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector(OPEN_OVERLAY)) return;
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        shortcuts.current.openCreate();
      } else if (event.key === '/') {
        event.preventDefault();
        shortcuts.current.focusSearch();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = Boolean(filters.q) || hasPanelFilters(filters);
  const clearHref = `/${filtersToQuery({ ...filters, q: undefined, categoryId: undefined, priority: undefined, source: undefined, sourceGroup: undefined })}`;
  const todayLabel = formatDay(days.today);

  return (
    <AppShell
      current="tasks"
      headerActions={<ViewSwitch filters={filters} />}
      primaryAction={
        <Button onClick={openCreate} className="h-9">
          <PlusIcon aria-hidden />
          Nueva tarea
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
          aria-label="Nueva tarea"
        >
          <PlusIcon className="size-6" aria-hidden />
        </button>
      }
    >
      <main
        className={cn(
          'mx-auto w-full px-4 pt-4 pb-8 md:px-6 md:pt-8',
          kanban ? 'max-w-6xl' : 'max-w-[800px]',
        )}
      >
        <div className="mb-4 flex items-center gap-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">Tareas</h1>
            <p className="text-muted-foreground text-sm first-letter:uppercase">{todayLabel}</p>
          </div>
          <div className="ml-auto md:hidden">
            <ViewSwitch filters={filters} compact />
          </div>
          <Button
            type="button"
            variant="ghost"
            className="size-11 md:hidden"
            onClick={() => (searchOpen ? setSearchOpen(false) : focusSearch())}
            aria-label="Buscar"
            aria-expanded={searchOpen}
          >
            <SearchIcon className="size-5" aria-hidden />
          </Button>
          <FiltersPanelButton
            active={hasPanelFilters(filters)}
            onClick={() => setPanelOpen(true)}
          />
        </div>

        <TaskFiltersBar
          filters={filters}
          categories={categories}
          sources={board.sources}
          today={days.today}
          searchInputRef={searchInputRef}
          searchOpen={searchOpen}
          onSearchOpenChange={setSearchOpen}
          panelOpen={panelOpen}
          onPanelOpenChange={setPanelOpen}
        />

        <div className="mt-6">
          {!kanban && groups.length > 0 && <GroupingSwitch filters={filters} />}
          {groups.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-14 text-center">
              <p className="text-muted-foreground">
                {filtered
                  ? 'Ninguna tarea coincide con los filtros.'
                  : EMPTY_MESSAGES[filters.date.kind]}
              </p>
              {filtered ? (
                <Button asChild variant="outline" className="h-11">
                  <Link href={clearHref} replace scroll={false}>
                    Quitar filtros
                  </Link>
                </Button>
              ) : (
                <Button onClick={openCreate} className="h-11">
                  <PlusIcon aria-hidden />
                  Nueva tarea
                </Button>
              )}
            </div>
          ) : kanban ? (
            <KanbanBoard
              columns={board.columns}
              categories={categoryMap}
              days={days}
              onOpen={openEdit}
              onDraggingChange={setDragging}
            />
          ) : (
            <TaskList
              groups={groups}
              categories={categoryMap}
              days={days}
              allCompletedHref={
                board.completedLimited
                  ? `/${filtersToQuery({ ...filters, allCompleted: true })}`
                  : undefined
              }
              onOpen={openEdit}
              onToggle={toggle}
            />
          )}
          {kanban && board.completedLimited && groups.length > 0 && (
            <Link
              href={`/${filtersToQuery({ ...filters, allCompleted: true })}`}
              className="text-muted-foreground hover:text-foreground mt-4 inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline"
            >
              Ver todas las completadas
            </Link>
          )}
        </div>
      </main>

      <TaskFormSheet
        target={formTarget}
        onClose={() => setFormTarget(null)}
        categories={categories}
        today={days.today}
        tomorrow={days.tomorrow}
      />
    </AppShell>
  );
}
