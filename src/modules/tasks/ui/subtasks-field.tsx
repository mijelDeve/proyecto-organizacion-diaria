'use client';

import { PlusIcon, XIcon } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/shared/ui/components/button';
import { Checkbox } from '@/shared/ui/components/checkbox';
import { Input } from '@/shared/ui/components/input';
import { cn } from '@/shared/ui/utils';
import { SUBTASK_TITLE_MAX, SUBTASKS_MAX, type Subtask } from '../domain/task';

/** Subtarea en edición, con una clave estable para React. */
export type SubtaskDraft = Subtask & { key: number };

export const toDrafts = (subtasks: readonly Subtask[]): SubtaskDraft[] =>
  subtasks.map((subtask, key) => ({ ...subtask, key }));

const append = (items: SubtaskDraft[], title: string): SubtaskDraft[] => [
  ...items,
  { key: Math.max(-1, ...items.map((item) => item.key)) + 1, title, done: false },
];

/** Lista para guardar: incluye lo escrito sin pulsar «Añadir» y descarta las que quedaron vacías. */
export function toSubtasks(items: SubtaskDraft[], draft: string): Subtask[] {
  return append(items, draft)
    .filter((item) => item.title.trim().length > 0)
    .map(({ title, done }) => ({ title, done }));
}

export function SubtasksField({
  items,
  onItemsChange,
  draft,
  onDraftChange,
}: {
  items: SubtaskDraft[];
  onItemsChange: (items: SubtaskDraft[]) => void;
  draft: string;
  onDraftChange: (draft: string) => void;
}) {
  const newInputRef = useRef<HTMLInputElement>(null);
  const full = items.length >= SUBTASKS_MAX;

  function add() {
    if (full || draft.trim().length === 0) return;
    onItemsChange(append(items, draft.trim()));
    onDraftChange('');
    newInputRef.current?.focus();
  }

  const change = (key: number, changes: Partial<Subtask>) =>
    onItemsChange(items.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">
        Subtareas{' '}
        <span className="text-muted-foreground font-normal tabular-nums">
          {items.length > 0
            ? `(${items.filter((item) => item.done).length}/${items.length})`
            : '(opcional)'}
        </span>
      </legend>
      {items.length > 0 && (
        <ul className="mb-1.5 flex flex-col gap-1">
          {items.map((item, index) => {
            const name = item.title.trim() || `Subtarea ${index + 1}`;
            return (
              <li key={item.key} className="flex items-center">
                <label className="-ml-3 flex size-11 shrink-0 cursor-pointer items-center justify-center">
                  <Checkbox
                    checked={item.done}
                    onCheckedChange={(checked) => change(item.key, { done: checked === true })}
                    aria-label={`Subtarea hecha: ${name}`}
                    className="size-5 rounded-full"
                  />
                </label>
                <Input
                  value={item.title}
                  onChange={(e) => change(item.key, { title: e.target.value })}
                  onKeyDown={(e) => {
                    // Enter pasa a la subtarea nueva en lugar de guardar la tarea
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    newInputRef.current?.focus();
                  }}
                  maxLength={SUBTASK_TITLE_MAX}
                  autoComplete="off"
                  aria-label={`Título de la subtarea ${index + 1}`}
                  className={cn(
                    'h-11 min-w-0 flex-1 text-base',
                    item.done && 'text-muted-foreground line-through',
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground size-11 shrink-0"
                  onClick={() => onItemsChange(items.filter((other) => other.key !== item.key))}
                  aria-label={`Quitar subtarea: ${name}`}
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          ref={newInputRef}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            // Con texto, Enter añade la subtarea; vacío, guarda la tarea como en el resto de campos
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || draft.trim().length === 0) return;
            e.preventDefault();
            add();
          }}
          maxLength={SUBTASK_TITLE_MAX}
          disabled={full}
          placeholder={full ? `Máximo ${SUBTASKS_MAX} subtareas` : 'Añadir subtarea…'}
          autoComplete="off"
          enterKeyHint="enter"
          aria-label="Nueva subtarea"
          className="h-11 min-w-0 flex-1 text-base"
        />
        <Button
          type="button"
          variant="outline"
          className="size-11 shrink-0"
          onClick={add}
          disabled={full || draft.trim().length === 0}
          aria-label="Añadir subtarea"
        >
          <PlusIcon aria-hidden />
        </Button>
      </div>
    </fieldset>
  );
}
