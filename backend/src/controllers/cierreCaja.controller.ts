import type { NextFunction, Response } from 'express';
import { cierreCajaService } from '../services/cierreCaja.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class CierreCajaController {
  async resumenDia(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fecha = typeof req.query.fecha === 'string' ? req.query.fecha : undefined;
      const data = await cierreCajaService.obtenerResumenDia(fecha);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async registrar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await cierreCajaService.registrarCierre(
        req.body as {
          fecha?: string;
          efectivoContado: number;
          contadosPorMetodo?: Record<string, number>;
          observaciones?: string | null;
        },
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async historial(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = req.query.limit ? Math.min(100, Number(req.query.limit)) : 30;
      const data = await cierreCajaService.listarHistorial(limit);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }
}

export const cierreCajaController = new CierreCajaController();
