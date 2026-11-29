import type { NextFunction, Response } from 'express';
import { bitacoraService } from '../services/bitacora.service.js';
import type { AuthenticatedRequest } from '../types/auth.types.js';

export class BitacoraController {
  async listar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const desde = typeof req.query.desde === 'string' && req.query.desde ? req.query.desde : undefined;
      const hasta = typeof req.query.hasta === 'string' && req.query.hasta ? req.query.hasta : undefined;
      const usuarioId = req.query.usuarioId ? Number(req.query.usuarioId) : undefined;
      const entidad = typeof req.query.entidad === 'string' && req.query.entidad ? req.query.entidad : undefined;
      const accion = typeof req.query.accion === 'string' && req.query.accion ? req.query.accion : undefined;
      const limit = req.query.limit ? Math.min(500, Math.max(1, Number(req.query.limit))) : 200;

      const data = await bitacoraService.listar({
        desde,
        hasta,
        usuarioId: usuarioId && Number.isInteger(usuarioId) ? usuarioId : undefined,
        entidad,
        accion,
        limit
      });
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }
}

export const bitacoraController = new BitacoraController();
