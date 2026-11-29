import type { NextFunction, Response } from 'express';
import { backupService } from '../services/backup.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class BackupController {
  async listar(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await backupService.listarRespaldos();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async generar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await backupService.generarRespaldo('MANUAL', req.user!.id, extractClientIp(req));
      res.status(201).json({ data });
    } catch (err) {
      next(err);
    }
  }

  async restaurar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { nombreArchivo } = req.body as { nombreArchivo: string };
      const data = await backupService.restaurarRespaldo(
        nombreArchivo,
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async verificar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { nombreArchivo } = req.body as { nombreArchivo: string };
      const data = await backupService.verificarRespaldo(
        nombreArchivo,
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async descargar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const nombreArchivo = String(req.params.nombreArchivo || '');
      const fullPath = backupService.obtenerRutaDescarga(nombreArchivo);
      res.download(fullPath, nombreArchivo);
    } catch (err) {
      next(err);
    }
  }
}

export const backupController = new BackupController();
