import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { vehiculoService } from '../services/vehiculo.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class VehiculoController {
  async listar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const estado = typeof req.query.estado === 'string' && req.query.estado !== 'TODOS' ? req.query.estado : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await vehiculoService.listar({ estado, search });
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async obtener(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de vehículo inválido.', 400, 'INVALID_ID');
      }
      const data = await vehiculoService.obtenerPorId(id);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async crear(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await vehiculoService.crear(
        req.body as Parameters<typeof vehiculoService.crear>[0],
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
        throw new AppError('Identificador de vehículo inválido.', 400, 'INVALID_ID');
      }
      const updated = await vehiculoService.actualizar(
        id,
        req.body as Parameters<typeof vehiculoService.actualizar>[1],
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
}

export const vehiculoController = new VehiculoController();
