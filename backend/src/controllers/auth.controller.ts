import type { NextFunction, Response } from 'express';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../middlewares/auth.middleware.js';
import { authService } from '../services/auth.service.js';
import { bitacoraService } from '../services/bitacora.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class AuthController {
  async login(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { username, password } = req.body as { username: string; password: string };
      const { user, token } = await authService.login(username, password, extractClientIp(req));

      res.cookie(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.HTTPS_ENABLED || env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000,
        path: '/'
      });

      res.json({ user, token });
    } catch (err) {
      next(err);
    }
  }

  async logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user) {
        await bitacoraService.registrar({
          usuarioId: req.user.id,
          accion: 'LOGOUT',
          entidad: 'Usuario',
          entidadId: req.user.id,
          detalle: { username: req.user.username },
          ip: extractClientIp(req)
        });
      }

      res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
      res.json({ message: 'Sesión cerrada correctamente.' });
    } catch (err) {
      next(err);
    }
  }

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.json({ user: req.user });
  }
}

export const authController = new AuthController();
