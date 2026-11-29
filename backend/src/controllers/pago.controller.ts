import type { NextFunction, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { garantiaPenalidadService } from '../services/garantiaPenalidad.service.js';
import { pagoService, type RegistrarPagoInput } from '../services/pago.service.js';
import { pdfConstanciaService } from '../services/pdfConstancia.service.js';
import { extractClientIp, type AuthenticatedRequest } from '../types/auth.types.js';

export class PagoController {
  async listarMetodos(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const onlyActive = req.query.activos === 'true';
      const data = await pagoService.listarMetodosPago(onlyActive);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async crearMetodo(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await pagoService.crearMetodoPago(
        req.body as { codigo: string; nombre: string; requiereNroOperacion: boolean },
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }

  async listar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const contratoId = req.query.contratoId ? Number(req.query.contratoId) : undefined;
      const clienteId = req.query.clienteId ? Number(req.query.clienteId) : undefined;
      const metodoPagoId = req.query.metodoPagoId ? Number(req.query.metodoPagoId) : undefined;
      const desde = typeof req.query.desde === 'string' && req.query.desde ? req.query.desde : undefined;
      const hasta = typeof req.query.hasta === 'string' && req.query.hasta ? req.query.hasta : undefined;
      const soloVigentes = req.query.soloVigentes === 'true';
      const tipo = typeof req.query.tipo === 'string' && req.query.tipo ? req.query.tipo : undefined;

      const data = await pagoService.listar({
        contratoId: contratoId && Number.isInteger(contratoId) ? contratoId : undefined,
        clienteId: clienteId && Number.isInteger(clienteId) ? clienteId : undefined,
        metodoPagoId: metodoPagoId && Number.isInteger(metodoPagoId) ? metodoPagoId : undefined,
        desde,
        hasta,
        soloVigentes,
        tipo
      });
      res.json({ data });
    } catch (err) {
      next(err);
    }
  }

  async verificarOperacion(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const nro = typeof req.query.nro === 'string' ? req.query.nro : '';
      const result = await pagoService.verificarNroOperacion(nro);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async registrar(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await pagoService.registrar(
        req.body as RegistrarPagoInput,
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async anular(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de pago inválido.', 400, 'INVALID_ID');
      }
      const { motivo } = req.body as { motivo: string };
      const result = await pagoService.anular(id, motivo, req.user!.id, extractClientIp(req));
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async emitirConstanciaPdf(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de pago inválido.', 400, 'INVALID_ID');
      }
      const { buffer, filename } = await pdfConstanciaService.generarConstanciaPago(id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }

  async devolverGarantia(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de garantía inválido.', 400, 'INVALID_ID');
      }
      const { observacionDevolucion } = req.body as { observacionDevolucion?: string };
      const updated = await garantiaPenalidadService.devolverGarantia(
        id,
        observacionDevolucion,
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }

  async registrarPenalidad(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const contratoId = Number(req.params.contratoId);
      if (!Number.isInteger(contratoId) || contratoId <= 0) {
        throw new AppError('Identificador de contrato inválido.', 400, 'INVALID_ID');
      }
      const result = await garantiaPenalidadService.registrarPenalidad(
        contratoId,
        req.body as { concepto: string; monto: number; observacion?: string },
        req.user!.id,
        extractClientIp(req)
      );
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async anularPenalidad(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Identificador de penalidad inválido.', 400, 'INVALID_ID');
      }
      const updated = await garantiaPenalidadService.anularPenalidad(
        id,
        req.user!.id,
        extractClientIp(req)
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
}

export const pagoController = new PagoController();
