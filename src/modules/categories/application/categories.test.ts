import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import {
  CategoryNameTakenError,
  CategoryNotFoundError,
  CategoryValidationError,
} from '../domain/category-errors';
import { InMemoryCategoryRepository } from '../infrastructure/testing/in-memory-category-repository';
import { createCategory } from './create-category';
import { deleteCategory } from './delete-category';
import { listCategories } from './list-categories';
import { updateCategory } from './update-category';

let deps: { categories: InMemoryCategoryRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(() => {
  deps = {
    categories: new InMemoryCategoryRepository(),
    clock: new FixedClock(),
    ids: new SequentialIds(),
  };
});

describe('categorías', () => {
  it('se crean con nombre y color de la paleta', async () => {
    const created = await createCategory(deps, { name: '  Trabajo ', color: 'blue' });
    expect(created).toMatchObject({ name: 'Trabajo', color: 'blue' });
    await expect(createCategory(deps, { name: 'X', color: '#ff0000' })).rejects.toThrow(
      CategoryValidationError,
    );
    await expect(createCategory(deps, { name: 'x'.repeat(41), color: 'red' })).rejects.toThrow(
      '40',
    );
  });

  it('el nombre es único sin distinguir mayúsculas', async () => {
    const trabajo = await createCategory(deps, { name: 'Trabajo', color: 'blue' });
    await expect(createCategory(deps, { name: 'TRABAJO', color: 'red' })).rejects.toThrow(
      CategoryNameTakenError,
    );
    const casa = await createCategory(deps, { name: 'Casa', color: 'green' });
    await expect(
      updateCategory(deps, casa.id, { name: 'trabajo', color: 'green' }),
    ).rejects.toThrow(CategoryNameTakenError);
    // Cambiar solo las mayúsculas de su propio nombre está permitido
    expect(
      await updateCategory(deps, trabajo.id, { name: 'TRABAJO', color: 'teal' }),
    ).toMatchObject({
      name: 'TRABAJO',
      color: 'teal',
    });
  });

  it('se listan por nombre y se eliminan', async () => {
    await createCategory(deps, { name: 'Salud', color: 'red' });
    const casa = await createCategory(deps, { name: 'Casa', color: 'green' });
    expect((await listCategories(deps)).map((c) => c.name)).toEqual(['Casa', 'Salud']);
    await deleteCategory(deps, casa.id);
    await expect(deleteCategory(deps, casa.id)).rejects.toThrow(CategoryNotFoundError);
    await expect(updateCategory(deps, casa.id, { name: 'X', color: 'red' })).rejects.toThrow(
      CategoryNotFoundError,
    );
  });
});
