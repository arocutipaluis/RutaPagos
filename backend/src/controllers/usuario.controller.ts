import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { usuarioService } from '../services/usuario.service.js';
import { extractClientIp, type AuthenticatedRequest, type RolUsuario } from '../types/auth.types.js';

export class UsuarioController {
  async listar(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const usuarios = await usuarioService.listar();
      res.json({ data: usuarios });
    } catch (err) {
      next(err);
    }
  }

  async crear(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await usuarioService.crear(
        req.body as {
          username: string;
          nombreCompleto: string;
          password: string;
          rol: RolUsuario;
        },
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }

  async actualizar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de usuario inválido.', 400, 'INVALID_ID');
      }
      const updated = await usuarioService.actualizar(
        id,
        req.body as {
          nombreCompleto?: string;
          rol?: RolUsuario;
          activo?: boolean;
          password?: string;
          desbloquear?: boolean;
        },
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
}

export const usuarioController = new UsuarioController();
