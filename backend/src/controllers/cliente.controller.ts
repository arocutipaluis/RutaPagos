import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { clienteService, type CreateClienteInput } from '../services/cliente.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class ClienteController {
  async listar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await clienteService.listar(search);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async obtener(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de cliente inválido.', 400, 'INVALID_ID');
      }
      const data = await clienteService.obtenerPorId(id);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async verificarDocumento(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const nro = typeof req.query.nroDocumento === 'string' ? req.query.nroDocumento : '';
      const result = await clienteService.verificarDocumento(nro);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async crear(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await clienteService.crear(
        req.body as CreateClienteInput,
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
        throw new AppError('Identificador de cliente inválido.', 400, 'INVALID_ID');
      }
      const updated = await clienteService.actualizar(
        id,
        req.body as Parameters<typeof clienteService.actualizar>[1],
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
}

export const clienteController = new ClienteController();
