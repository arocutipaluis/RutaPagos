import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import { env } from '../config/env.js';

export function errorMiddleware(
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
        ...(err.details !== undefined ? { details: err.details } : {})
      }
    });
    return;
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.flatten().fieldErrors;
    const firstIssue = err.issues[0]?.message || 'Datos de entrada inválidos';
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: firstIssue,
        details: fieldErrors
      }
    });
    return;
  }

  // Error de restricción única de Prisma (P2002)
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === 'P2002'
  ) {
    res.status(409).json({
      error: {
        code: 'UNIQUE_CONSTRAINT',
        message: 'Ya existe un registro con un valor único duplicado.'
      }
    });
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[Error no controlado]', err);
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocurrió un error interno en el servidor. Intente nuevamente.'
    }
  });
}
