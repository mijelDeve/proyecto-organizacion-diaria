/** Aplica las migraciones pendientes de `drizzle/` sobre DATABASE_URL. */
import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL (copia .env.example a .env).');
  process.exit(1);
}

const pool = new Pool({ connectionString: url, max: 1 });
migrate(drizzle(pool), { migrationsFolder: 'drizzle' })
  .then(() => console.log('Migraciones aplicadas.'))
  .catch((error: unknown) => {
    console.error('No se pudieron aplicar las migraciones:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
