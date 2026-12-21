import { DomainError } from '@/shared/domain/domain-error';

export class TaskValidationError extends DomainError {
  readonly code = 'validation';
}

export class TaskNotFoundError extends DomainError {
  readonly code = 'not_found';

  constructor() {
    super('La tarea no existe o fue eliminada.');
  }
}

export class TaskCategoryNotFoundError extends DomainError {
  readonly code = 'validation';

  constructor() {
    super('La categoría elegida ya no existe.', 'categoryId');
  }
}
