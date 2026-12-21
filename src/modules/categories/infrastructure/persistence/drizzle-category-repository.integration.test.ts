import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, SequentialIds } from '@/shared/domain/testing';
import { closeDatabase, database } from '@/shared/infrastructure/database';
import { resetDatabase } from '@/shared/infrastructure/testing/database';
import { createCategory } from '../../application/create-category';
import { listCategories } from '../../application/list-categories';
import { updateCategory } from '../../application/update-category';
import { CategoryNameTakenError } from '../../domain/category-errors';
import { seedCategories } from './category.seed';
import { DrizzleCategoryRepository } from './drizzle-category-repository';

let deps: { categories: DrizzleCategoryRepository; clock: FixedClock; ids: SequentialIds };

beforeEach(async () => {
  await resetDatabase();
  deps = {
    categories: new DrizzleCategoryRepository(database()),
    clock: new FixedClock(),
    ids: new SequentialIds(),
  };
});

afterAll(() => closeDatabase());

describe('DrizzleCategoryRepository', () => {
  it('el índice único no distingue mayúsculas', async () => {
    const casa = await createCategory(deps, { name: 'Casa', color: 'green' });
    await expect(createCategory(deps, { name: 'CASA', color: 'red' })).rejects.toThrow(
      CategoryNameTakenError,
    );
    const otra = await createCategory(deps, { name: 'Otra', color: 'red' });
    await expect(updateCategory(deps, otra.id, { name: 'casa', color: 'red' })).rejects.toThrow(
      CategoryNameTakenError,
    );
    expect(await updateCategory(deps, casa.id, { name: 'casa', color: 'teal' })).toMatchObject({
      name: 'casa',
      color: 'teal',
    });
  });

  it('la semilla es idempotente y respeta las existentes', async () => {
    await createCategory(deps, { name: 'trabajo', color: 'gray' });
    expect(await seedCategories(database())).toBe(3);
    expect(await seedCategories(database())).toBe(0);
    expect(await listCategories(deps)).toEqual([
      expect.objectContaining({ name: 'Casa', color: 'green' }),
      expect.objectContaining({ name: 'Personal', color: 'violet' }),
      expect.objectContaining({ name: 'Salud', color: 'red' }),
      expect.objectContaining({ name: 'trabajo', color: 'gray' }),
    ]);
  });
});
