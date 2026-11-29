import { calcularResumenFinanciero } from '../domain/saldoCalculator.js';
import { AppError } from '../errors/AppError.js';
import { contratoRepository } from '../repositories/contrato.repository.js';
import { garantiaPenalidadRepository } from '../repositories/garantiaPenalidad.repository.js';
import { round2 } from '../utils/money.js';
import { bitacoraService } from './bitacora.service.js';

export class GarantiaPenalidadService {
  async devolverGarantia(
    garantiaId: number,
    observacionDevolucion: string | undefined,
    actorId: number,
    ip: string
  ) {
    const garantia = await garantiaPenalidadRepository.findGarantiaById(garantiaId);
    if (!garantia) {
      throw new AppError('Garantía no encontrada.', 404, 'NOT_FOUND');
    }
    if (garantia.estado === 'DEVUELTA') {
      throw new AppError('Esta garantía ya fue marcada como devuelta.', 400, 'ALREADY_RETURNED');
    }

    const updated = await garantiaPenalidadRepository.marcarGarantiaDevuelta(garantiaId, {
      usuarioDevolucionId: actorId,
      fechaDevolucion: new Date(),
      observacionDevolucion: observacionDevolucion?.trim() || null
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'DEVOLUCION_GARANTIA',
      entidad: 'Garantia',
      entidadId: updated.id,
      detalle: {
        contrato: updated.contrato.codigo,
        monto: updated.monto,
        estado: updated.estado,
        observacionDevolucion: updated.observacionDevolucion
      },
      ip
    });

    return updated;
  }

  async registrarPenalidad(
    contratoId: number,
    input: { concepto: string; monto: number; observacion?: string | null },
    actorId: number,
    ip: string
  ) {
    const contrato = await contratoRepository.findById(contratoId);
    if (!contrato) {
      throw new AppError('Contrato no encontrado.', 404, 'NOT_FOUND');
    }
    if (contrato.estado === 'CANCELADO') {
      throw new AppError('No se pueden agregar penalidades a un contrato cancelado.', 400, 'CONTRACT_CANCELLED');
    }

    const monto = round2(input.monto);
    if (!Number.isFinite(monto) || monto <= 0) {
      throw new AppError('El monto de la penalidad debe ser mayor a cero.', 400, 'INVALID_AMOUNT');
    }

    const created = await garantiaPenalidadRepository.createPenalidad({
      contratoId,
      concepto: input.concepto.trim(),
      monto,
      usuarioId: actorId,
      observacion: input.observacion?.trim() || null
    });

    const contratoActualizado = await contratoRepository.findById(contratoId);
    const resumenFinanciero = calcularResumenFinanciero({
      montoAlquiler: contratoActualizado!.montoAlquiler,
      fechaInicio: contratoActualizado!.fechaInicio,
      pagos: contratoActualizado!.pagos,
      penalidades: contratoActualizado!.penalidades,
      garantias: contratoActualizado!.garantias
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'REGISTRO_PENALIDAD',
      entidad: 'Penalidad',
      entidadId: created.id,
      detalle: {
        contrato: contrato.codigo,
        concepto: created.concepto,
        monto: created.monto,
        saldoPendienteResultante: resumenFinanciero.saldoPendiente
      },
      ip
    });

    return { penalidad: created, resumenFinanciero };
  }

  async anularPenalidad(penalidadId: number, actorId: number, ip: string) {
    const pen = await garantiaPenalidadRepository.findPenalidadById(penalidadId);
    if (!pen) {
      throw new AppError('Penalidad no encontrada.', 404, 'NOT_FOUND');
    }
    if (pen.estado === 'ANULADA') {
      throw new AppError('La penalidad ya está anulada.', 400, 'ALREADY_VOIDED');
    }

    const updated = await garantiaPenalidadRepository.actualizarEstadoPenalidad(penalidadId, 'ANULADA');

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ANULACION_PENALIDAD',
      entidad: 'Penalidad',
      entidadId: pen.id,
      detalle: { contrato: pen.contrato.codigo, concepto: pen.concepto, monto: pen.monto },
      ip
    });

    return updated;
  }
}

export const garantiaPenalidadService = new GarantiaPenalidadService();
