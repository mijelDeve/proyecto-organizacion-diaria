/**
 * Preparación de la base de datos al arrancar el contenedor de producción:
 * aplica las migraciones pendientes y, solo en la primera instalación, crea las categorías iniciales
 * (si se borran después, no vuelven a aparecer). Se empaqueta con esbuild en `dist/setup.cjs`.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { seedCategories } from '@/modules/categories/infrastructure/persistence/category.seed';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL.');
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const { rows } = await pool.query<{ exists: boolean }>(
      "select to_regclass('public.categories') is not null as exists",
    );
    const firstInstall = !rows[0]?.exists;
    await migrate(drizzle(pool), { migrationsFolder: process.env.MIGRATIONS_DIR ?? 'drizzle' });
    console.log('Migraciones aplicadas.');
    if (firstInstall) {
      const created = await seedCategories(drizzle(pool));
      console.log(`Primera instalación: ${created} categorías iniciales creadas.`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('No se pudo preparar la base de datos:', error);
  process.exit(1);
});
