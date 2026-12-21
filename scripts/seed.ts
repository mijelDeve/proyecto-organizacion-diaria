/** Semilla idempotente: crea las categorías iniciales (Trabajo, Personal, Casa y Salud) que falten. */
import 'dotenv/config';
import { seedCategories } from '@/modules/categories/infrastructure/persistence/category.seed';
import { closeDatabase, database } from '@/shared/infrastructure/database';

seedCategories(database())
  .then((created) => console.log(`Semilla aplicada: ${created} categorías nuevas.`))
  .catch((error: unknown) => {
    console.error('No se pudo aplicar la semilla:', error);
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
