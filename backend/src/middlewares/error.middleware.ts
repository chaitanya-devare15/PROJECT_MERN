import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

export function notFoundMiddleware(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
    code: 'NOT_FOUND',
  });
}

export function createErrorMiddleware(nodeEnv: string) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        message: err.message,
        code: err.code,
        ...(err.errors.length > 0 ? { errors: err.errors } : {}),
      });
      return;
    }

    // Express JSON syntax error
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({
        success: false,
        message: 'Malformed JSON request body.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    // Payload too large from express.json
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        success: false,
        message: 'Request payload exceeds maximum allowed size.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }

    const message =
      err instanceof Error ? err.message : 'An unexpected error occurred.';
    logger.error('Unhandled server error', {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      error: message,
      ...(nodeEnv !== 'production' && err instanceof Error ? { stack: err.stack } : {}),
    });

    res.status(500).json({
      success: false,
      message:
        nodeEnv === 'production'
          ? 'An internal server error occurred.'
          : message,
      code: 'INTERNAL_ERROR',
    });
  };
}
