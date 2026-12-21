import { DomainError } from '@/shared/domain/domain-error';

export class CategoryValidationError extends DomainError {
  readonly code = 'validation';
}

export class CategoryNotFoundError extends DomainError {
  readonly code = 'not_found';

  constructor() {
    super('La categoría no existe o fue eliminada.');
  }
}

export class CategoryNameTakenError extends DomainError {
  readonly code = 'conflict';

  constructor(name: string) {
    super(`Ya existe una categoría llamada «${name}».`, 'name');
  }
}
