/**
 * Error de negocio esperado. `message` está en español y se puede mostrar al usuario;
 * `code` lo usan los adaptadores (por ejemplo, para elegir el estado HTTP).
 */
export abstract class DomainError extends Error {
  abstract readonly code: 'validation' | 'not_found' | 'conflict';
  /** Campo de entrada al que se refiere el error, si aplica. */
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = new.target.name;
    this.field = field;
  }
}
