'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { categories } from '@/composition/container';
import { invalidInput, runAction } from '@/shared/infrastructure/action-result';
import { CATEGORY_COLORS } from '../../domain/category-color';

const id = z.uuid({ message: 'Identificador no válido.' });
const fieldsSchema = z.object({
  name: z.string().max(200),
  color: z.enum(CATEGORY_COLORS, { message: 'Elige un color.' }),
});

function done<T>(data: T): T {
  // Las categorías se muestran en ambas pantallas
  revalidatePath('/');
  revalidatePath('/categorias');
  return data;
}

export async function createCategoryAction(input: z.input<typeof fieldsSchema>) {
  const parsed = fieldsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await categories.create(parsed.data)));
}

export async function updateCategoryAction(
  categoryId: string,
  input: z.input<typeof fieldsSchema>,
) {
  const parsed = z
    .object({ categoryId: id, fields: fieldsSchema })
    .safeParse({ categoryId, fields: input });
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () =>
    done(await categories.update(parsed.data.categoryId, parsed.data.fields)),
  );
}

export async function deleteCategoryAction(categoryId: string) {
  const parsed = id.safeParse(categoryId);
  if (!parsed.success) return invalidInput(parsed.error);
  return runAction(async () => done(await categories.delete(parsed.data)));
}
