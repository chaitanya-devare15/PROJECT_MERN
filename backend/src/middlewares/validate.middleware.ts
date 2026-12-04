import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { badRequest, type FieldValidationError } from '../utils/errors.js';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldValidationError[] };

export function validateBody<T>(
  validator: (body: unknown) => ValidationResult<T>
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = validator(req.body);
    if (!result.ok) {
      next(badRequest('Validation failed', 'VALIDATION_ERROR', result.errors));
      return;
    }
    req.validatedBody = result.value;
    next();
  };
}

export function validateQuery<T>(
  validator: (query: unknown) => ValidationResult<T>
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = validator(req.query);
    if (!result.ok) {
      next(badRequest('Invalid query parameters', 'VALIDATION_ERROR', result.errors));
      return;
    }
    req.validatedQuery = result.value;
    next();
  };
}
