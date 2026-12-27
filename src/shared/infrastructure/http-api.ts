import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { z } from 'zod';
import { DomainError } from '@/shared/domain/domain-error';
import { env } from './env';

export type ApiErrorCode =
  'invalid_request' | 'unauthorized' | 'not_found' | 'conflict' | 'internal';

const STATUS: Record<ApiErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  not_found: 404,
  conflict: 409,
  internal: 500,
};

/** Error de la API: se responde como `{ "error": { "code", "message", "fields"? } }`. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function errorResponse(error: ApiError): Response {
  return json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields && { fields: error.fields }),
      },
    },
    STATUS[error.code],
  );
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Nombre reservado en `API_KEYS`: esa clave solo sirve para las rutas del calendario. */
export const CALENDAR_SERVICE = 'calendario';

/** El servicio que llama a la API de tareas. La clave del calendario no sirve aquí. */
export function authenticate(request: Request): string {
  const service = identify(request);
  if (service === CALENDAR_SERVICE)
    throw new ApiError('unauthorized', 'La clave del calendario no sirve para esta ruta.');
  return service;
}

/** Solo el calendario lee las tareas de todos los orígenes y las planifica. */
export function authenticateCalendar(request: Request): void {
  if (identify(request) !== CALENDAR_SERVICE)
    throw new ApiError('unauthorized', 'Esta ruta es solo para el calendario.');
}

/**
 * Identifica el servicio por su clave (`Authorization: Bearer <clave>`).
 * Compara en tiempo constante contra todas las claves y nunca registra la recibida.
 */
function identify(request: Request): string {
  const keys = env().API_KEYS;
  if (keys.size === 0) throw new ApiError('unauthorized', 'La API está desactivada.');
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) throw new ApiError('unauthorized', 'Falta la clave de la API.');

  const received = digest(match[1]!);
  let service: string | null = null;
  for (const [name, key] of keys) {
    // Se recorren todas las claves aunque ya haya coincidencia
    if (timingSafeEqual(received, digest(key)) && service === null) service = name;
  }
  if (service === null) throw new ApiError('unauthorized', 'Clave de la API no válida.');
  return service;
}

export function validationError(error: z.ZodError): ApiError {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'body';
    fields[key] ??= issue.message;
  }
  return new ApiError('invalid_request', 'La petición no es válida.', fields);
}

const MAX_BODY_BYTES = 64 * 1024;

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES)
    throw new ApiError('invalid_request', 'El cuerpo es demasiado grande.');
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('invalid_request', 'El cuerpo debe ser JSON válido.');
  }
}

/** Ejecuta un handler y traduce cualquier error a la forma pública, sin detalles internos. */
export async function handle(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error);
    if (error instanceof DomainError) {
      const code: ApiErrorCode =
        error.code === 'not_found'
          ? 'not_found'
          : error.code === 'conflict'
            ? 'conflict'
            : 'invalid_request';
      return errorResponse(
        new ApiError(
          code,
          error.message,
          error.field ? { [error.field]: error.message } : undefined,
        ),
      );
    }
    console.error('[api] error inesperado', error);
    return errorResponse(new ApiError('internal', 'Error interno. Inténtalo más tarde.'));
  }
}
