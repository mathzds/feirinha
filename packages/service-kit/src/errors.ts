import type { FastifyError, FastifyInstance } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { STATUS_CODES } from 'node:http';

/** Corpo de erro no formato RFC 9457 (application/problem+json). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  code: string;
  requestId: string;
  errors?: unknown;
}

/**
 * Erro esperado, com status HTTP e um código estável para o cliente tratar.
 * Qualquer outro erro vira 500 e a mensagem original não vaza para fora.
 */
export class AppError extends Error {
  override name = 'AppError';
  readonly code: string;
  readonly statusCode: number;
  readonly details?: unknown;

  /** `cause` vai para o log, nunca para a resposta. */
  constructor(
    code: string,
    message: string,
    statusCode = 400,
    details?: unknown,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function isFastifyError(error: unknown): error is FastifyError & { statusCode: number } {
  return error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number';
}

export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const problem = (
      status: number,
      code: string,
      detail?: string,
      errors?: unknown,
    ): ProblemDetails => ({
      type: 'about:blank',
      title: STATUS_CODES[status] ?? 'Error',
      status,
      detail,
      instance: request.url,
      code,
      requestId: request.id,
      errors,
    });

    let body: ProblemDetails;
    if (hasZodFastifySchemaValidationErrors(error)) {
      body = problem(400, 'VALIDATION_FAILED', 'Request validation failed', error.validation);
    } else if (error instanceof AppError) {
      // 5xx esperado (dependência fora, por exemplo) ainda é falha do servidor: precisa aparecer no log.
      if (error.statusCode >= 500) request.log.error({ err: error }, error.message);
      body = problem(error.statusCode, error.code, error.message, error.details);
    } else if (isFastifyError(error) && error.statusCode < 500) {
      // Erros do próprio Fastify: JSON malformado, payload grande demais, etc.
      body = problem(error.statusCode, error.code, error.message);
    } else {
      request.log.error({ err: error }, 'unhandled error');
      body = problem(500, 'INTERNAL_ERROR');
    }

    return reply.code(body.status).type('application/problem+json').send(body);
  });

  app.setNotFoundHandler((request, reply) => {
    const body: ProblemDetails = {
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: `Route ${request.method} ${request.url} not found`,
      instance: request.url,
      code: 'ROUTE_NOT_FOUND',
      requestId: request.id,
    };
    return reply.code(404).type('application/problem+json').send(body);
  });
}
