import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Resource not found'
    }
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.fields ? { fields: err.fields } : {})
      }
    });
    return;
  }

  const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown>; message?: string };
  if (mongoErr?.code === 11000) {
    const key = mongoErr.keyPattern ? Object.keys(mongoErr.keyPattern)[0] : 'field';
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: `Duplicate value for ${key}`
      }
    });
    return;
  }

  if ((err as { name?: string })?.name === 'CastError') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid identifier format'
      }
    });
    return;
  }

  logger.error({ err }, 'Unhandled server error');
  res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: 'Something went wrong. Please try again.'
    }
  });
}
