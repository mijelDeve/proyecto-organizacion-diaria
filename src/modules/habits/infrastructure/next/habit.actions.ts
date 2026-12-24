'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { habits } from '@/composition/container';
import { isCalendarDate } from '@/shared/domain/calendar-date';
import { invalidInput, runAction } from '@/shared/infrastructure/action-result';

const id = z.uuid({ message: 'Identificador no válido.' });
const fieldsSchema = z.object({
  name: z.string().max(200),
  weekdays: z.array(z.number().int().min(0).max(6), { message: 'Elige al menos un día.' }).max(7),
});
const dateSchema = z.string().refine(isCalendarDate, { message: 'Fecha no válida.' });

function done<T>(data: T): T {
  revalidatePath('/habitos');
  return data;
}

export async function createHabitAction(input: z.input<typeof fieldsSchema>) {
  const parsed = fieldsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await habits.create(parsed.data)));
}

export async function updateHabitAction(habitId: string, input: z.input<typeof fieldsSchema>) {
  const parsed = z
    .object({ habitId: id, fields: fieldsSchema })
    .safeParse({ habitId, fields: input });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await habits.update(parsed.data.habitId, parsed.data.fields)));
}

export async function pauseHabitAction(habitId: string, paused: boolean) {
  const parsed = z.object({ habitId: id, paused: z.boolean() }).safeParse({ habitId, paused });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await habits.pause(parsed.data.habitId, parsed.data.paused)));
}

export async function deleteHabitAction(habitId: string) {
  const parsed = id.safeParse(habitId);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await habits.delete(parsed.data)));
}

export async function reorderHabitAction(habitId: string, direction: 'up' | 'down') {
  const parsed = z
    .object({ habitId: id, direction: z.enum(['up', 'down']) })
    .safeParse({ habitId, direction });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () =>
    done(await habits.reorder(parsed.data.habitId, parsed.data.direction)),
  );
}

export async function setHabitCheckAction(habitId: string, date: string, isDone: boolean) {
  const parsed = z
    .object({ habitId: id, date: dateSchema, done: z.boolean() })
    .safeParse({ habitId, date, done: isDone });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await habits.setCheck(parsed.data)));
}
