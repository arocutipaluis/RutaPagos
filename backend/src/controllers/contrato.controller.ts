import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { contratoService } from '../services/contrato.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class ContratoController {
  async listar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const estado = typeof req.query.estado === 'string' && req.query.estado !== 'TODOS' ? req.query.estado : undefined;
      const clienteId = req.query.clienteId ? Number(req.query.clienteId) : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await contratoService.listar({
        estado,
        clienteId: clienteId && Number.isInteger(clienteId) ? clienteId : undefined,
        search
      });
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async obtener(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de contrato inválido.', 400, 'INVALID_ID');
      }
      const data = await contratoService.obtenerPorId(id);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async crear(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await contratoService.crear(
        req.body as Parameters<typeof contratoService.crear>[0],
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }

  async cambiarEstado(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de contrato inválido.', 400, 'INVALID_ID');
      }
      const { estado } = req.body as { estado: 'VIGENTE' | 'FINALIZADO' | 'CANCELADO' };
      const updated = await contratoService.cambiarEstado(id, estado, req.user!.id, extractClientIp(req));
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
}

export const contratoController = new ContratoController();
