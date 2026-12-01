import type { NextFunction, Response } from 'express';
import { bitacoraService } from '../services/bitacora.service.js';
import { exportService } from '../services/export.service.js';
import { reporteService, type FiltroReporteIngresos } from '../services/reporte.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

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
      const filtros = parseFiltrosReporte(req.query);
      const { buffer, filename } = await exportService.exportarExcel(filtros);
      await bitacoraService.registrar({
        usuarioId: req.user?.id ?? null,
        accion: 'EXPORTAR_REPORTE_EXCEL',
        entidad: 'Reporte',
        entidadId: filename,
        detalle: { formato: 'xlsx', filtros },
        ip: extractClientIp(req)
      });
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
      const filtros = parseFiltrosReporte(req.query);
      const { buffer, filename } = await exportService.exportarPdf(filtros);
      await bitacoraService.registrar({
        usuarioId: req.user?.id ?? null,
        accion: 'EXPORTAR_REPORTE_PDF',
        entidad: 'Reporte',
        entidadId: filename,
        detalle: { formato: 'pdf', filtros },
        ip: extractClientIp(req)
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
}

export const reporteController = new ReporteController();
