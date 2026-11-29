import type { NextFunction, Response } from 'express';
import { exportService } from '../services/export.service.js';
import { reporteService, type FiltroReporteIngresos } from '../services/reporte.service.js';
import type { AuthenticatedRequest } from '../types/auth.types.js';

function parseFiltrosReporte(query: AuthenticatedRequest['query']): FiltroReporteIngresos {
  const desde = typeof query.desde === 'string' && query.desde ? query.desde : undefined;
  const hasta = typeof query.hasta === 'string' && query.hasta ? query.hasta : undefined;
  const metodoPagoId = query.metodoPagoId ? Number(query.metodoPagoId) : undefined;
  const clienteId = query.clienteId ? Number(query.clienteId) : undefined;

  return {
    desde,
    hasta,
    metodoPagoId: metodoPagoId && Number.isInteger(metodoPagoId) ? metodoPagoId : undefined,
    clienteId: clienteId && Number.isInteger(clienteId) ? clienteId : undefined
  };
}

export class ReporteController {
  async resumenOperativo(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await reporteService.resumenOperativo();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async ingresos(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await reporteService.reporteIngresos(parseFiltrosReporte(req.query));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async saldosPendientes(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const clienteId = req.query.clienteId ? Number(req.query.clienteId) : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await reporteService.saldosPendientes({
        clienteId: clienteId && Number.isInteger(clienteId) ? clienteId : undefined,
        search
      });
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async exportarExcel(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { buffer, filename } = await exportService.exportarExcel(parseFiltrosReporte(req.query));
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }

  async exportarPdf(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { buffer, filename } = await exportService.exportarPdf(parseFiltrosReporte(req.query));
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
}

export const reporteController = new ReporteController();
