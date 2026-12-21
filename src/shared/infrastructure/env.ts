import 'server-only';
import { z } from 'zod';

const SERVICE_NAME = /^[a-z][a-z0-9-]{0,39}$/;

/** `API_KEYS=nombre:clave,otro:clave2`. Vacío = API desactivada. */
const apiKeysSchema = z
  .string()
  .optional()
  .transform((raw, ctx) => {
    const keys = new Map<string, string>();
    for (const entry of (raw ?? '').split(',').map((part) => part.trim())) {
      if (!entry) continue;
      const separator = entry.indexOf(':');
      const name = separator > 0 ? entry.slice(0, separator).trim() : '';
      const key = separator > 0 ? entry.slice(separator + 1).trim() : '';
      if (!SERVICE_NAME.test(name) || name === 'manual') {
        ctx.addIssue({
          code: 'custom',
          message: `API_KEYS: «${name || entry.slice(0, 20)}» no es un nombre de servicio válido`,
        });
        continue;
      }
      if (key.length < 32) {
        ctx.addIssue({
          code: 'custom',
          message: `API_KEYS: la clave de «${name}» es demasiado corta`,
        });
        continue;
      }
      if (keys.has(name)) {
        ctx.addIssue({ code: 'custom', message: `API_KEYS: «${name}» está repetido` });
        continue;
      }
      keys.set(name, key);
    }
    return keys;
  });

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  APP_TIMEZONE: z
    .string()
    .default('America/Lima')
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'APP_TIMEZONE no es una zona horaria IANA válida'),
  API_KEYS: apiKeysSchema,
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/** Se valida al primer uso, no al importar: así `pnpm build` funciona sin variables ni base de datos. */
export function env(): Env {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map(
        (issue) => `- ${issue.path.join('.')}: ${issue.message}`,
      );
      throw new Error(`Variables de entorno inválidas:\n${issues.join('\n')}`);
    }
    cached = parsed.data;
  }
  return cached;
}
