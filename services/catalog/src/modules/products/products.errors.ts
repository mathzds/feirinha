import { AppError } from '@feirinha/service-kit';

export class ProductNotFoundError extends AppError {
  constructor(key: string) {
    super('PRODUCT_NOT_FOUND', `Product ${key} not found`, 404);
  }
}

export class SlugTakenError extends AppError {
  constructor(slug: string) {
    super('SLUG_TAKEN', `Slug ${slug} is already used by another product`, 409, { slug });
  }
}
