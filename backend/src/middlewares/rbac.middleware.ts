import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import type { AuthenticatedRequest, RolUsuario } from '../types/auth.types.js';

export function authorizeRoles(...allowedRoles: RolUsuario[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Acceso no autorizado.', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.rol)) {
      next(
        new AppError(
          'No tienes permisos para realizar esta acción. Se requiere rol de Administrador.',
          403,
          'FORBIDDEN'
        )
      );
      return;
    }

    next();
  };
}
