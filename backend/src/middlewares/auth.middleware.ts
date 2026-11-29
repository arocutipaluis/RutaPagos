import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { authService } from '../services/auth.service.js';
import type { AuthenticatedRequest } from '../types/auth.types.js';

export const AUTH_COOKIE_NAME = 'rutapagos_token';

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice('Bearer '.length).trim();
    }

    if (!token) {
      throw new AppError('Acceso no autorizado. Inicia sesión para continuar.', 401, 'UNAUTHORIZED');
    }

    const payload = authService.verifyToken(token);
    const activeUser = await authService.resolveActiveUser(payload.sub);
    req.user = activeUser;
    next();
  } catch (err) {
    next(err);
  }
}
