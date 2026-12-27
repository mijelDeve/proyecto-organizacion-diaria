'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { tasks } from '@/composition/container';
import { invalidInput, runAction } from '@/shared/infrastructure/action-result';
import { TASK_PRIORITIES } from '../../domain/task-priority';
import { TASK_STATUSES } from '../../domain/task-status';

// La forma se valida aquí; las reglas de negocio (longitudes, fechas reales…) las aplica el dominio.
const id = z.uuid({ message: 'Identificador no válido.' });
const optionalText = z.string().max(5000).nullable().optional();

const taskFieldsSchema = z.object({
  title: z.string().max(1000),
  description: optionalText,
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: z.string().max(10).nullable().optional(),
  categoryId: id.nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  subtasks: z
    .array(z.object({ title: z.string().max(1000), done: z.boolean() }))
    .max(200)
    .optional(),
});

const moveSchema = z.object({
  taskId: id,
  status: z.enum(TASK_STATUSES),
  previousTaskId: id.nullable(),
  nextTaskId: id.nullable(),
});

function done<T>(data: T): T {
  revalidatePath('/');
  return data;
}

export async function createTaskAction(input: z.input<typeof taskFieldsSchema>) {
  const parsed = taskFieldsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done((await tasks.create(parsed.data)).task));
}

export async function updateTaskAction(taskId: string, input: z.input<typeof taskFieldsSchema>) {
  const parsed = z
    .object({ taskId: id, changes: taskFieldsSchema })
    .safeParse({ taskId, changes: input });
  if (!parsed.success) return invalidInput(parsed.error);
  // La fecha del formulario es el día de la tarea: el dominio decide si es el planeado o el propio
  const { dueDate: day, ...changes } = parsed.data.changes;
  return runAction(async () =>
    done(await tasks.update({ id: parsed.data.taskId, changes: { ...changes, day } })),
  );
}

/** Completar o desmarcar desde la casilla: desmarcar devuelve la tarea a «Por hacer». */
export async function setTaskDoneAction(taskId: string, isDone: boolean) {
  const parsed = z.object({ taskId: id, isDone: z.boolean() }).safeParse({ taskId, isDone });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () =>
    done(
      await tasks.update({
        id: parsed.data.taskId,
        changes: { status: parsed.data.isDone ? 'done' : 'todo' },
      }),
    ),
  );
}

export async function moveTaskAction(input: z.input<typeof moveSchema>) {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await tasks.move(parsed.data)));
}

export async function deleteTaskAction(taskId: string) {
  const parsed = id.safeParse(taskId);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await tasks.delete(parsed.data)));
}
