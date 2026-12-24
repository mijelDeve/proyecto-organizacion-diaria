import { DomainError } from '@/shared/domain/domain-error';

export class HabitValidationError extends DomainError {
  readonly code = 'validation';
}

export class HabitNotFoundError extends DomainError {
  readonly code = 'not_found';

  constructor() {
    super('El hábito no existe o fue eliminado.');
  }
}

/** Marcar un día que no se puede marcar: futuro, que no toca o anterior a la creación. */
export class HabitDayNotAllowedError extends DomainError {
  readonly code = 'validation';
}
