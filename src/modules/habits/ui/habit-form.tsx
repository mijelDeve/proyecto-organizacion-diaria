'use client';

import { ArrowDownIcon, ArrowUpIcon, PauseIcon, PlayIcon, Trash2Icon } from 'lucide-react';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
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
import { ResponsiveSheet } from '@/shared/ui/responsive-sheet';
import { cn } from '@/shared/ui/utils';
import type { HabitView } from '../application/habit-view';
import { HABIT_NAME_MAX, WEEK_ORDER, type Weekday } from '../domain/habit';
import {
  createHabitAction,
  deleteHabitAction,
  pauseHabitAction,
  reorderHabitAction,
  updateHabitAction,
} from '../infrastructure/next/habit.actions';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from './labels';

export type HabitFormTarget = { mode: 'create' } | { mode: 'edit'; habit: HabitView };

type HabitFormSheetProps = {
  target: HabitFormTarget | null;
  /** Ids de los hábitos activos en su orden actual, para saber si se puede subir o bajar. */
  order: string[];
  onClose: () => void;
};

const EVERY_DAY: Weekday[] = [...WEEK_ORDER];
const WORK_DAYS: Weekday[] = [1, 2, 3, 4, 5];

export function HabitFormSheet({ target, order, onClose }: HabitFormSheetProps) {
  const [open, setOpen] = useState(target !== null);
  const [shown, setShown] = useState(target);
  const [version, setVersion] = useState(0);
  if (target !== null && target !== shown) {
    setShown(target);
    setVersion(version + 1);
    setOpen(true);
  }
  if (target === null && open) setOpen(false);
  if (!shown) return null;
  return <HabitFormBody key={version} target={shown} order={order} open={open} onClose={onClose} />;
}

function HabitFormBody({
  target,
  order,
  open,
  onClose,
}: {
  target: HabitFormTarget;
  order: string[];
  open: boolean;
  onClose: () => void;
}) {
  const editing = target.mode === 'edit' ? target.habit : null;
  const formId = useId();
  const [name, setName] = useState(editing?.name ?? '');
  const [weekdays, setWeekdays] = useState<Weekday[]>(editing?.weekdays ?? EVERY_DAY);
  const [errors, setErrors] = useState<{ name?: string; weekdays?: string }>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const index = editing ? order.indexOf(editing.id) : -1;
  const canReorder = editing !== null && !editing.paused && index !== -1;

  function toggleDay(day: Weekday) {
    setWeekdays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );
    setErrors((current) => ({ ...current, weekdays: undefined }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const local = {
      ...(name.trim().length === 0 && { name: 'Escribe un nombre.' }),
      ...(weekdays.length === 0 && { weekdays: 'Elige al menos un día.' }),
    };
    if (local.name || local.weekdays) {
      setErrors(local);
      return;
    }
    startTransition(async () => {
      const fields = { name, weekdays };
      const result = editing
        ? await updateHabitAction(editing.id, fields)
        : await createHabitAction(fields);
      if (!result.ok) {
        setErrors({ name: result.fields?.name, weekdays: result.fields?.weekdays });
        toast.error(result.error);
        return;
      }
      toast.success(editing ? 'Hábito guardado' : 'Hábito creado');
      onClose();
    });
  }

  function run(work: () => Promise<{ ok: boolean; error?: string }>, success?: string) {
    startTransition(async () => {
      const result = await work();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (success) {
        toast.success(success);
        setConfirmDelete(false);
        onClose();
      }
    });
  }

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={(next) => !next && !pending && onClose()}
        title={editing ? 'Editar hábito' : 'Nuevo hábito'}
        footer={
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
        }
      >
        <form id={formId} onSubmit={submit} className="flex flex-col gap-5 pb-2" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name`}>Nombre</Label>
            <Input
              id={`${formId}-name`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((current) => ({ ...current, name: undefined }));
              }}
              maxLength={HABIT_NAME_MAX}
              placeholder="Ej.: Leer 20 minutos"
              autoComplete="off"
              enterKeyHint="done"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? `${formId}-name-error` : undefined}
              className="h-11 text-base"
            />
            {errors.name && (
              <p id={`${formId}-name-error`} className="text-destructive text-sm">
                {errors.name}
              </p>
            )}
          </div>

          <fieldset aria-describedby={errors.weekdays ? `${formId}-days-error` : undefined}>
            <legend className="mb-2 text-sm font-medium">Días</legend>
            <div className="flex flex-wrap gap-1">
              {WEEK_ORDER.map((day) => {
                const checked = weekdays.includes(day);
                return (
                  <label
                    key={day}
                    className={cn(
                      'has-focus-visible:ring-ring pressable relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border text-sm font-medium select-none has-focus-visible:ring-2',
                      checked
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'text-muted-foreground hover:text-foreground hover:border-foreground/40',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDay(day)}
                      className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
                      aria-label={WEEKDAY_LONG[day]}
                    />
                    <span aria-hidden>{WEEKDAY_SHORT[day]}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-1 flex gap-1">
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground h-11 px-2 text-sm md:h-9"
                onClick={() => setWeekdays(EVERY_DAY)}
              >
                Todos los días
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground h-11 px-2 text-sm md:h-9"
                onClick={() => setWeekdays(WORK_DAYS)}
              >
                Lunes a viernes
              </Button>
            </div>
            {errors.weekdays && (
              <p id={`${formId}-days-error`} className="text-destructive text-sm">
                {errors.weekdays}
              </p>
            )}
          </fieldset>

          {editing && (
            <section aria-label="Más acciones" className="flex flex-col gap-2 border-t pt-4">
              {canReorder && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1 md:h-9"
                    disabled={pending || index === 0}
                    onClick={() => run(() => reorderHabitAction(editing.id, 'up'))}
                  >
                    <ArrowUpIcon aria-hidden />
                    Subir
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1 md:h-9"
                    disabled={pending || index === order.length - 1}
                    onClick={() => run(() => reorderHabitAction(editing.id, 'down'))}
                  >
                    <ArrowDownIcon aria-hidden />
                    Bajar
                  </Button>
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 md:h-9"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => pauseHabitAction(editing.id, !editing.paused),
                      editing.paused ? 'Hábito reanudado' : 'Hábito pausado',
                    )
                  }
                >
                  {editing.paused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
                  {editing.paused ? 'Reanudar' : 'Pausar'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive hover:text-destructive h-11 flex-1 md:h-9"
                  disabled={pending}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2Icon aria-hidden />
                  Eliminar
                </Button>
              </div>
              {!editing.paused && (
                <p className="text-muted-foreground text-sm">
                  Pausar lo oculta sin borrar su historial.
                </p>
              )}
            </section>
          )}
        </form>
      </ResponsiveSheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{editing?.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              También se borra todo su historial. Si solo quieres dejarlo por un tiempo, páusalo.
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
                if (editing) run(() => deleteHabitAction(editing.id), 'Hábito eliminado');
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
