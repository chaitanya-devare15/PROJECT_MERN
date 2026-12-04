export interface FieldValidationError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors: FieldValidationError[];
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors: FieldValidationError[] = []
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function badRequest(
  message: string,
  code = 'VALIDATION_ERROR',
  errors: FieldValidationError[] = []
): AppError {
  return new AppError(400, code, message, errors);
}

export function unauthorized(message = 'Authentication required.', code = 'UNAUTHORIZED'): AppError {
  return new AppError(401, code, message);
}

export function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN'): AppError {
  return new AppError(403, code, message);
}

export function notFound(message = 'Resource not found.', code = 'NOT_FOUND'): AppError {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = 'STATE_CONFLICT'): AppError {
  return new AppError(409, code, message);
}

export function unprocessable(message: string, code = 'UNPROCESSABLE_ENTITY'): AppError {
  return new AppError(422, code, message);
}

export function payloadTooLarge(message = 'Uploaded file exceeds maximum allowed size.'): AppError {
  return new AppError(413, 'PAYLOAD_TOO_LARGE', message);
}

export function tooManyRequests(message = 'Too many requests. Please try again later.'): AppError {
  return new AppError(429, 'RATE_LIMITED', message);
}
