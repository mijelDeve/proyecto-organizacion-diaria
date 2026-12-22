'use client';

import { CheckIcon, Trash2Icon } from 'lucide-react';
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
import type { CategoryView } from '../application/category-view';
import { CATEGORY_NAME_MAX } from '../domain/category';
import { CATEGORY_COLORS, type CategoryColor } from '../domain/category-color';
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from '../infrastructure/next/category.actions';
import { COLOR_LABELS } from './labels';

export type CategoryFormTarget =
  { mode: 'create' } | { mode: 'edit'; category: CategoryView; taskCount: number };

type CategoryFormSheetProps = { target: CategoryFormTarget | null; onClose: () => void };

export function CategoryFormSheet({ target, onClose }: CategoryFormSheetProps) {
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
  return <CategoryFormBody key={version} target={shown} open={open} onClose={onClose} />;
}

function CategoryFormBody({
  target,
  open,
  onClose,
}: {
  target: CategoryFormTarget;
  open: boolean;
  onClose: () => void;
}) {
  const editing = target.mode === 'edit' ? target : null;
  const formId = useId();
  const [name, setName] = useState(editing?.category.name ?? '');
  const [color, setColor] = useState<CategoryColor>(editing?.category.color ?? 'blue');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length === 0) {
      setError('Escribe un nombre.');
      return;
    }
    startTransition(async () => {
      const fields = { name, color };
      const result = editing
        ? await updateCategoryAction(editing.category.id, fields)
        : await createCategoryAction(fields);
      if (!result.ok) {
        setError(result.fields?.name ?? null);
        toast.error(result.error);
        return;
      }
      toast.success(editing ? 'Categoría guardada' : 'Categoría creada');
      onClose();
    });
  }

  function remove() {
    if (!editing) return;
    startTransition(async () => {
      const result = await deleteCategoryAction(editing.category.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setConfirmDelete(false);
      toast.success('Categoría eliminada');
      onClose();
    });
  }

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={(next) => !next && !pending && onClose()}
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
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
            <Label htmlFor={`${formId}-name`}>Nombre</Label>
            <Input
              id={`${formId}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={CATEGORY_NAME_MAX}
              autoComplete="off"
              enterKeyHint="done"
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${formId}-name-error` : undefined}
              className="h-11 text-base"
            />
            {error && (
              <p id={`${formId}-name-error`} className="text-destructive text-sm">
                {error}
              </p>
            )}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Color</legend>
            <div className="flex flex-wrap gap-1">
              {CATEGORY_COLORS.map((value) => (
                <label
                  key={value}
                  title={COLOR_LABELS[value]}
                  className="has-focus-visible:ring-ring pressable relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:ring-2"
                >
                  <input
                    type="radio"
                    name={`${formId}-color`}
                    value={value}
                    checked={color === value}
                    onChange={() => setColor(value)}
                    className="sr-only"
                    aria-label={COLOR_LABELS[value]}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'inline-flex size-8 items-center justify-center rounded-full transition-shadow duration-150',
                      color === value && 'ring-foreground ring-offset-card ring-2 ring-offset-2',
                    )}
                    style={{ backgroundColor: `var(--cat-${value})` }}
                  >
                    {color === value && <CheckIcon className="size-4 text-white drop-shadow" />}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </form>
      </ResponsiveSheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{editing?.category.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteMessage(editing?.taskCount ?? 0)}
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

/** La confirmación avisa de que las tareas no se eliminan. */
function deleteMessage(taskCount: number): string {
  if (taskCount === 0) return 'No tiene tareas. Esta acción no se puede deshacer.';
  if (taskCount === 1) return 'Su tarea no se elimina: quedará sin categoría.';
  return `Sus ${taskCount} tareas no se eliminan: quedarán sin categoría.`;
}
