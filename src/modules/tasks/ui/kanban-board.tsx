'use client';

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRightLeftIcon, GripVerticalIcon } from 'lucide-react';
import {
  useEffect,
  useId,
  useState,
  useTransition,
  type KeyboardEventHandler,
  type PointerEventHandler,
} from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/ui/components/dropdown-menu';
import { cn } from '@/shared/ui/utils';
import type { TaskView } from '../application/task-view';
import { TASK_STATUSES, type TaskStatus } from '../domain/task-status';
import { moveTaskAction } from '../infrastructure/next/task.actions';
import { STATUS_LABELS } from './labels';
import { TaskMeta, type DayContext } from './task-meta';
import type { CategoryOption } from './types';

type Columns = Record<TaskStatus, TaskView[]>;

type KanbanBoardProps = {
  columns: Columns;
  categories: Map<string, CategoryOption>;
  days: DayContext;
  onOpen: (task: TaskView) => void;
  /** Avisa mientras hay un arrastre en curso (la actualización automática se pausa). */
  onDraggingChange?: (dragging: boolean) => void;
};

function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return desktop;
}

const findStatus = (columns: Columns, id: string): TaskStatus | undefined =>
  (TASK_STATUSES as readonly string[]).includes(id)
    ? (id as TaskStatus)
    : TASK_STATUSES.find((status) => columns[status].some((task) => task.id === id));

const withStatus = (task: TaskView, status: TaskStatus): TaskView =>
  task.status === status
    ? task
    : { ...task, status, overdue: status === 'done' ? false : task.overdue };

export function KanbanBoard({
  columns: serverColumns,
  categories,
  days,
  onOpen,
  onDraggingChange,
}: KanbanBoardProps) {
  // Copia local para la actualización optimista; se reemplaza cuando llegan datos del servidor.
  const [columns, setColumns] = useState(serverColumns);
  const [previousServer, setPreviousServer] = useState(serverColumns);
  if (serverColumns !== previousServer) {
    setPreviousServer(serverColumns);
    setColumns(serverColumns);
  }
  const [mobileStatus, setMobileStatus] = useState<TaskStatus>('todo');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<{
    columns: Columns;
    status: TaskStatus;
    index: number;
  } | null>(null);
  const [, startTransition] = useTransition();
  const isDesktop = useIsDesktop();
  const dndId = useId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function persistMove(task: TaskView, status: TaskStatus, list: TaskView[], rollback: Columns) {
    const index = list.findIndex((t) => t.id === task.id);
    startTransition(async () => {
      const result = await moveTaskAction({
        taskId: task.id,
        status,
        previousTaskId: list[index - 1]?.id ?? null,
        nextTaskId: list[index + 1]?.id ?? null,
      });
      if (!result.ok) {
        setColumns(rollback);
        toast.error(`No se pudo mover la tarea. ${result.error}`);
      }
    });
  }

  /** «Mover a…»: la tarea va al inicio de la columna de destino. */
  function moveTo(task: TaskView, target: TaskStatus) {
    const rollback = columns;
    const source = findStatus(columns, task.id);
    if (!source || source === target) return;
    setColumns({
      ...columns,
      [source]: columns[source].filter((t) => t.id !== task.id),
      [target]: [withStatus(task, target), ...columns[target]],
    });
    startTransition(async () => {
      const result = await moveTaskAction({
        taskId: task.id,
        status: target,
        previousTaskId: null,
        nextTaskId: null,
      });
      if (!result.ok) {
        setColumns(rollback);
        toast.error(`No se pudo mover la tarea. ${result.error}`);
      } else if (!isDesktop) {
        toast.success(`Movida a ${STATUS_LABELS[target]}`);
      }
    });
  }

  function onDragStart({ active }: DragStartEvent) {
    const id = String(active.id);
    const status = findStatus(columns, id)!;
    setActiveId(id);
    setSnapshot({ columns, status, index: columns[status].findIndex((t) => t.id === id) });
    onDraggingChange?.(true);
  }

  // Al pasar sobre otra columna, la tarjeta se mueve a ella para ver dónde caerá.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = findStatus(columns, String(active.id));
    const to = findStatus(columns, String(over.id));
    if (!from || !to || from === to) return;
    setColumns((current) => {
      const task = current[from].find((t) => t.id === active.id);
      if (!task) return current;
      const overIndex = current[to].findIndex((t) => t.id === over.id);
      const insertAt = overIndex >= 0 ? overIndex : current[to].length;
      const target = [...current[to]];
      target.splice(insertAt, 0, withStatus(task, to));
      return { ...current, [from]: current[from].filter((t) => t.id !== active.id), [to]: target };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    onDraggingChange?.(false);
    const before = snapshot;
    setSnapshot(null);
    if (!over || !before) {
      if (before) setColumns(before.columns);
      return;
    }
    const id = String(active.id);
    const status = findStatus(columns, id);
    if (!status) return;

    let list = columns[status];
    const oldIndex = list.findIndex((t) => t.id === id);
    const overIndex = list.findIndex((t) => t.id === over.id);
    if (overIndex >= 0 && overIndex !== oldIndex) list = arrayMove(list, oldIndex, overIndex);
    const next = { ...columns, [status]: list };
    setColumns(next);

    const newIndex = list.findIndex((t) => t.id === id);
    if (status === before.status && newIndex === before.index) return; // sin cambios
    persistMove(list[newIndex]!, status, list, before.columns);
  }

  const activeTask = activeId
    ? TASK_STATUSES.flatMap((s) => columns[s]).find((t) => t.id === activeId)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Móvil: una sola columna con selector */}
      <div
        role="group"
        aria-label="Columna visible"
        className="bg-secondary grid grid-cols-3 gap-1 rounded-xl p-1 md:hidden"
      >
        {TASK_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={mobileStatus === status}
            onClick={() => setMobileStatus(status)}
            className={cn(
              'pressable flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm',
              mobileStatus === status
                ? 'bg-card dark:bg-input font-medium shadow-sm'
                : 'text-muted-foreground',
            )}
          >
            {STATUS_LABELS[status]}
            <span className="text-muted-foreground text-xs tabular-nums">
              {columns[status].length}
            </span>
          </button>
        ))}
      </div>

      <DndContext
        // id estable: evita que los ids de accesibilidad difieran entre servidor y cliente
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          if (snapshot) setColumns(snapshot.columns);
          setSnapshot(null);
          setActiveId(null);
          onDraggingChange?.(false);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Para mover una tarea, pulsa espacio o intro. Usa las flechas para moverla y pulsa espacio o intro para soltarla, o Escape para cancelar.',
          },
          announcements: {
            onDragStart: () => 'Tarea seleccionada.',
            onDragOver: ({ over }) =>
              over ? 'Tarea sobre una nueva posición.' : 'Tarea fuera de las columnas.',
            onDragEnd: ({ over }) =>
              over ? 'Tarea soltada.' : 'Tarea soltada fuera de las columnas.',
            onDragCancel: () => 'Movimiento cancelado.',
          },
        }}
      >
        <div className="grid gap-4 md:grid-cols-3">
          {TASK_STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columns[status]}
              hiddenOnMobile={mobileStatus !== status}
              categories={categories}
              days={days}
              isDesktop={isDesktop}
              onOpen={onOpen}
              onMove={moveTo}
            />
          ))}
        </div>
        <DragOverlay>
          {activeTask ? (
            <CardBody
              task={activeTask}
              category={activeTask.categoryId ? categories.get(activeTask.categoryId) : undefined}
              days={days}
              className="shadow-lg"
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  hiddenOnMobile,
  categories,
  days,
  isDesktop,
  onOpen,
  onMove,
}: {
  status: TaskStatus;
  tasks: TaskView[];
  hiddenOnMobile: boolean;
  categories: Map<string, CategoryOption>;
  days: DayContext;
  isDesktop: boolean;
  onOpen: (task: TaskView) => void;
  onMove: (task: TaskView, target: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      aria-label={`${STATUS_LABELS[status]} (${tasks.length})`}
      className={cn(
        'bg-secondary/60 flex min-h-40 flex-col rounded-xl p-2',
        hiddenOnMobile && 'max-md:hidden',
      )}
    >
      <h2 className="text-muted-foreground hidden items-center gap-2 px-2 pt-1 pb-2 text-sm font-semibold md:flex">
        {STATUS_LABELS[status]}
        <span className="bg-background rounded-full px-2 text-xs font-normal tabular-nums">
          {tasks.length}
        </span>
      </h2>
      <SortableContext
        id={status}
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          ref={setNodeRef}
          className={cn(
            'flex min-h-24 flex-1 flex-col gap-2 rounded-lg transition-colors duration-150',
            isOver && 'bg-accent/60',
          )}
        >
          {tasks.map((task) => (
            <SortableCard
              key={task.id}
              task={task}
              category={task.categoryId ? categories.get(task.categoryId) : undefined}
              days={days}
              isDesktop={isDesktop}
              onOpen={onOpen}
              onMove={onMove}
            />
          ))}
          {tasks.length === 0 && (
            <li className="text-muted-foreground flex flex-1 items-center justify-center px-4 py-8 text-center text-sm">
              Sin tareas
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({
  task,
  category,
  days,
  isDesktop,
  onOpen,
  onMove,
}: {
  task: TaskView;
  category?: CategoryOption;
  days: DayContext;
  isDesktop: boolean;
  onOpen: (task: TaskView) => void;
  onMove: (task: TaskView, target: TaskStatus) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // Escritorio: se arrastra desde cualquier punto de la tarjeta (con el ratón)
      onPointerDown={
        isDesktop ? (listeners?.onPointerDown as PointerEventHandler | undefined) : undefined
      }
      className={cn('list-none', isDragging && 'opacity-40')}
    >
      <CardBody
        task={task}
        category={category}
        days={days}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            // En escritorio el ratón ya arrastra desde la tarjeta: el asa solo aporta el teclado
            {...(isDesktop
              ? { onKeyDown: listeners?.onKeyDown as KeyboardEventHandler | undefined }
              : listeners)}
            aria-label={`Reordenar «${task.title}»`}
            aria-roledescription="tarea arrastrable"
            className="text-muted-foreground hover:text-foreground pressable -ml-1 inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing md:size-8"
          >
            <GripVerticalIcon className="size-4" aria-hidden />
          </button>
        }
        onOpen={() => onOpen(task)}
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger
              className="text-muted-foreground hover:bg-accent hover:text-foreground pressable active:bg-accent inline-flex size-11 shrink-0 items-center justify-center rounded-md md:size-8"
              aria-label={`Mover «${task.title}» a…`}
            >
              <ArrowRightLeftIcon className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Mover a…</DropdownMenuLabel>
              {TASK_STATUSES.filter((s) => s !== task.status).map((status) => (
                <DropdownMenuItem
                  key={status}
                  className="min-h-11 md:min-h-8"
                  onSelect={() => onMove(task, status)}
                >
                  {STATUS_LABELS[status]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </li>
  );
}

function CardBody({
  task,
  category,
  days,
  handle,
  menu,
  onOpen,
  className,
}: {
  task: TaskView;
  category?: CategoryOption;
  days: DayContext;
  handle?: React.ReactNode;
  menu?: React.ReactNode;
  onOpen?: () => void;
  className?: string;
}) {
  return (
    <div className={cn('bg-card flex items-start gap-1 rounded-lg border p-1.5 pr-1', className)}>
      {handle ?? (
        <span className="inline-flex size-8 shrink-0 items-center justify-center">
          <GripVerticalIcon className="text-muted-foreground size-4" aria-hidden />
        </span>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="press-surface min-w-0 flex-1 rounded-md px-1 py-1.5 text-left"
      >
        <span
          className={cn(
            'block text-[15px] leading-snug font-medium break-words',
            task.status === 'done' && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </span>
        <TaskMeta task={task} category={category} days={days} showDate />
      </button>
      {menu}
    </div>
  );
}
