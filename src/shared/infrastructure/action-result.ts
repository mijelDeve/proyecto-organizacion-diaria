import 'server-only';
import type { z } from 'zod';
import { DomainError } from '@/shared/domain/domain-error';

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> };

const GENERIC_ERROR = 'No se pudo completar la acción. Inténtalo de nuevo.';

/** Ejecuta un caso de uso y traduce sus errores a un resultado para la interfaz. */
export async function runAction<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof DomainError) {
      return {
        ok: false,
        error: error.message,
        ...(error.field && { fields: { [error.field]: error.message } }),
      };
    }
    console.error('[action] error inesperado', error);
    return { ok: false, error: GENERIC_ERROR };
  }
}

/** Resultado para una entrada que no pasa la validación de Zod. */
export function invalidInput(error: z.ZodError): ActionResult<never> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const last = issue.path[issue.path.length - 1];
    const key = last === undefined ? 'form' : String(last);
    fields[key] ??= issue.message;
  }
  return { ok: false, error: 'Revisa los datos del formulario.', fields };
}
