/** Separación entre posiciones al crear tareas o renumerar una columna. */
export const POSITION_STEP = 1024;

/** Posición para colocar una tarea al inicio de una columna cuya primera posición es `first`. */
export function topPosition(first: number | null): number {
  return first === null ? 0 : first - POSITION_STEP;
}

/**
 * Posición entre dos vecinas visibles (`null` si no hay vecina por ese lado).
 * Devuelve `null` si no queda espacio entre ellas y hay que renumerar la columna.
 * Sin ninguna vecina, quien llama coloca la tarea al inicio de la columna.
 */
export function positionBetween(previous: number | null, next: number | null): number | null {
  if (previous !== null && next !== null) {
    const middle = previous + (next - previous) / 2;
    return previous < middle && middle < next ? middle : null;
  }
  if (previous !== null) return previous + POSITION_STEP;
  if (next !== null) return next - POSITION_STEP;
  return null;
}
