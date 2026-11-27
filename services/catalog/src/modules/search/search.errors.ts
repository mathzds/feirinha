import { AppError } from '@feirinha/service-kit';

export class SearchUnavailableError extends AppError {
  constructor(cause: unknown) {
    super('SEARCH_UNAVAILABLE', 'Search is temporarily unavailable', 503, undefined, { cause });
  }
}
