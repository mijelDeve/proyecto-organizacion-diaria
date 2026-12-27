'use client';

import { ExternalLinkIcon, Trash2Icon } from 'lucide-react';
import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { CalendarDate } from '@/shared/domain/calendar-date';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/components/alert-dialog';
import { Button } from '@/shared/ui/components/button';
import { Input } from '@/shared/ui/components/input';
import { Label } from '@/shared/ui/components/label';
import { Textarea } from '@/shared/ui/components/textarea';
import { ResponsiveSheet } from '@/shared/ui/responsive-sheet';
import { cn, openDatePicker } from '@/shared/ui/utils';
import type { TaskView } from '../application/task-view';
import { DESCRIPTION_MAX, TITLE_MAX } from '../domain/task';
import { TASK_PRIORITIES, type TaskPriority } from '../domain/task-priority';
import { TASK_STATUSES, type TaskStatus } from '../domain/task-status';
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
} from '../infrastructure/next/task.actions';
import { formatDay, STATUS_LABELS } from './labels';
import { PriorityLabel } from './priority-label';
import { SubtasksField, toDrafts, toSubtasks } from './subtasks-field';
import type { CategoryOption } from './types';

export type TaskFormTarget =
  { mode: 'create'; dueDate: CalendarDate | null } | { mode: 'edit'; task: TaskView };

type TaskFormSheetProps = {
  target: TaskFormTarget | null;
  onClose: () => void;
  categories: CategoryOption[];
  today: CalendarDate;
  tomorrow: CalendarDate;
};

/** Formulario único para crear y editar. Solo el título es obligatorio. */
export function TaskFormSheet({
  target,
  onClose,
  categories,
  today,
  tomorrow,
}: TaskFormSheetProps) {
  const [open, setOpen] = useState(target !== null);
  // Conserva el último destino mientras se anima el cierre
  const [shown, setShown] = useState(target);
  // Cada apertura monta un formulario nuevo, con su estado inicial
  const [version, setVersion] = useState(0);
  if (target !== null && target !== shown) {
    setShown(target);
    setVersion(version + 1);
    setOpen(true);
  }
  if (target === null && open) setOpen(false);

  if (!shown) return null;
  return (
    <TaskFormBody
      key={version}
      target={shown}
      open={open}
      onClose={onClose}
      categories={categories}
      today={today}
      tomorrow={tomorrow}
    />
  );
}

function ChoiceChip({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'has-focus-visible:ring-ring pressable relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm select-none has-focus-visible:ring-2',
        checked
          ? 'border-primary bg-primary/10 text-foreground font-medium'
          : 'text-muted-foreground hover:bg-accent',
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

function TaskFormBody({
  target,
  open,
  onClose,
  categories,
  today,
  tomorrow,
}: Omit<TaskFormSheetProps, 'target'> & { target: TaskFormTarget; open: boolean }) {
  const editing = target.mode === 'edit' ? target.task : null;
  const formId = useId();
  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [dueDate, setDueDate] = useState<CalendarDate | null>(
    editing ? editing.dueDate : target.mode === 'create' ? target.dueDate : null,
  );
  const [priority, setPriority] = useState<TaskPriority>(editing?.priority ?? 'medium');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '');
  const [status, setStatus] = useState<TaskStatus>(editing?.status ?? 'todo');
  const [subtasks, setSubtasks] = useState(() => toDrafts(editing?.subtasks ?? []));
  const [newSubtask, setNewSubtask] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const fieldId = (name: string) => `${formId}-${name}`;
  const errorFor = (name: string) =>
    errors[name] ? (
      <p id={fieldId(`${name}-error`)} className="text-destructive text-sm">
        {errors[name]}
      </p>
    ) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim().length === 0) {
      setErrors({ title: 'Escribe un título.' });
      return;
    }
    const fields = {
      title,
      description: description.trim() ? description : null,
      dueDate,
      priority,
      categoryId: categoryId || null,
      subtasks: toSubtasks(subtasks, newSubtask),
      ...(editing && { status }),
    };
    startTransition(async () => {
      const result = editing
        ? await updateTaskAction(editing.id, fields)
        : await createTaskAction(fields);
      if (!result.ok) {
        setErrors(result.fields ?? {});
        toast.error(result.error);
        return;
      }
      toast.success(editing ? 'Tarea guardada' : 'Tarea creada');
      onClose();
    });
  }

  function remove() {
    if (!editing) return;
    startTransition(async () => {
      const result = await deleteTaskAction(editing.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setConfirmDelete(false);
      toast.success('Tarea eliminada');
      onClose();
    });
  }

  const dateShortcuts: { label: string; value: CalendarDate | null }[] = [
    { label: 'Hoy', value: today },
    { label: 'Mañana', value: tomorrow },
    { label: 'Sin fecha', value: null },
  ];
  const customDate = dueDate !== null && dueDate !== today && dueDate !== tomorrow;

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={(next) => !next && !pending && onClose()}
        title={editing ? 'Editar tarea' : 'Nueva tarea'}
        footer={
          <>
            {editing && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive h-11 px-3"
                onClick={() => setConfirmDelete(true)}
                disabled={pending}
              >
                <Trash2Icon aria-hidden />
                Eliminar
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={onClose}
                disabled={pending}
              >
                Cancelar
              </Button>
              <Button type="submit" form={formId} className="h-11 min-w-24" disabled={pending}>
                {pending ? 'Guardando…' : editing ? 'Guardar' : 'Crear'}
              </Button>
            </div>
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="flex flex-col gap-5 pb-2" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId('title')}>Título</Label>
            <Input
              id={fieldId('title')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={TITLE_MAX}
              placeholder="¿Qué tienes que hacer?"
              autoComplete="off"
              enterKeyHint="done"
              required
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? fieldId('title-error') : undefined}
              className="h-11 text-base"
            />
            {errorFor('title')}
          </div>

          <div className="flex flex-col gap-1.5">
            <SubtasksField
              items={subtasks}
              onItemsChange={setSubtasks}
              draft={newSubtask}
              onDraftChange={setNewSubtask}
            />
            {errorFor('subtasks')}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Fecha</legend>
            <div className="flex flex-wrap gap-2">
              {dateShortcuts.map((option) => (
                <ChoiceChip
                  key={option.label}
                  name={fieldId('date')}
                  checked={dueDate === option.value}
                  onChange={() => setDueDate(option.value)}
                >
                  {option.label}
                </ChoiceChip>
              ))}
              <label
                className={cn(
                  'has-focus-visible:ring-ring relative inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm has-focus-visible:ring-2',
                  customDate ? 'border-primary bg-primary/10 font-medium' : 'text-muted-foreground',
                )}
              >
                <span className="pointer-events-none">
                  {customDate ? formatDay(dueDate!, today) : 'Elegir fecha…'}
                </span>
                <input
                  type="date"
                  aria-label="Elegir fecha"
                  value={dueDate ?? ''}
                  onChange={(e) => setDueDate(e.target.value || null)}
                  onClick={(e) => openDatePicker(e.currentTarget)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
            {errorFor('dueDate')}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Prioridad</legend>
            <div className="flex flex-wrap gap-2">
              {[...TASK_PRIORITIES].reverse().map((value) => (
                <ChoiceChip
                  key={value}
                  name={fieldId('priority')}
                  checked={priority === value}
                  onChange={() => setPriority(value)}
                >
                  <PriorityLabel priority={value} className="opacity-100" />
                </ChoiceChip>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId('category')}>Categoría</Label>
            <select
              id={fieldId('category')}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="border-input bg-background focus-visible:ring-ring/50 h-11 rounded-md border px-3 text-base focus-visible:ring-[3px] md:text-sm"
            >
              <option value="">Sin categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {errorFor('categoryId')}
          </div>

          {editing && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Estado</legend>
              <div className="flex flex-wrap gap-2">
                {TASK_STATUSES.map((value) => (
                  <ChoiceChip
                    key={value}
                    name={fieldId('status')}
                    checked={status === value}
                    onChange={() => setStatus(value)}
                  >
                    {STATUS_LABELS[value]}
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId('description')}>
              Descripción <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Textarea
              id={fieldId('description')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={DESCRIPTION_MAX}
              rows={3}
              className="text-base md:text-sm"
            />
            {errorFor('description')}
          </div>

          {editing && editing.source !== 'manual' && (
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>
                Creada por <span className="text-foreground font-medium">{editing.source}</span>
                {editing.sourceGroup && (
                  <>
                    {' · '}
                    <span className="text-foreground font-medium">{editing.sourceGroup}</span>
                  </>
                )}
              </span>
              {editing.externalUrl && (
                <a
                  href={editing.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline"
                >
                  Abrir en {editing.source}
                  <ExternalLinkIcon className="size-3.5" aria-hidden />
                </a>
              )}
            </p>
          )}
        </form>
      </ResponsiveSheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar la tarea?</AlertDialogTitle>
            <AlertDialogDescription>
              «{editing?.title}» se eliminará definitivamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11" disabled={pending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 h-11"
              onClick={(event) => {
                event.preventDefault();
                remove();
              }}
              disabled={pending}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
