import { calcularResumenFinanciero, calcularTotalAlquiler } from '../domain/saldoCalculator.js';
import { AppError } from '../errors/AppError.js';
import { clienteRepository } from '../repositories/cliente.repository.js';
import { contratoRepository } from '../repositories/contrato.repository.js';
import { vehiculoRepository } from '../repositories/vehiculo.repository.js';
import { calculateRentalDays } from '../utils/date.js';
import { round2 } from '../utils/money.js';
import { bitacoraService } from './bitacora.service.js';

export class ContratoService {
  private enriquecerContrato<
    T extends {
      montoAlquiler: number;
      fechaInicio: Date;
      pagos: Array<{ tipo: string; monto: number; anulado: boolean; fechaPago: Date }>;
      penalidades: Array<{ monto: number; estado: string }>;
      garantias: Array<{ monto: number; estado: string }>;
    }
  >(contrato: T) {
    const resumen = calcularResumenFinanciero({
      montoAlquiler: contrato.montoAlquiler,
      fechaInicio: contrato.fechaInicio,
      pagos: contrato.pagos,
      penalidades: contrato.penalidades,
      garantias: contrato.garantias
    });

    return {
      ...contrato,
      resumenFinanciero: resumen
    };
  }

  async listar(filter: { estado?: string; clienteId?: number; search?: string }) {
    const contratos = await contratoRepository.findMany(filter);
    return contratos.map((c) => this.enriquecerContrato(c));
  }

  async obtenerPorId(id: number) {
    const contrato = await contratoRepository.findById(id);
    if (!contrato) {
      throw new AppError('Contrato no encontrado.', 404, 'NOT_FOUND');
    }
    return this.enriquecerContrato(contrato);
  }

  async crear(
    input: {
      clienteId: number;
      vehiculoId: number;
      fechaInicio: string;
      fechaFin: string;
      tarifaDiaria?: number;
      observaciones?: string | null;
    },
    actorId: number,
    ip: string
  ) {
    const cliente = await clienteRepository.findById(input.clienteId);
    if (!cliente) {
      throw new AppError('El cliente seleccionado no existe.', 404, 'CLIENT_NOT_FOUND');
    }

    const vehiculo = await vehiculoRepository.findById(input.vehiculoId);
    if (!vehiculo) {
      throw new AppError('El vehículo seleccionado no existe.', 404, 'VEHICLE_NOT_FOUND');
    }
    if (vehiculo.estado !== 'DISPONIBLE') {
      throw new AppError(
        `El vehículo ${vehiculo.placa} no está disponible (estado actual: ${vehiculo.estado}).`,
        409,
        'VEHICLE_UNAVAILABLE'
      );
    }

    const fechaInicio = new Date(input.fechaInicio);
    const fechaFin = new Date(input.fechaFin);
    if (Number.isNaN(fechaInicio.getTime()) || Number.isNaN(fechaFin.getTime())) {
      throw new AppError('Las fechas de inicio y fin deben ser válidas.', 400, 'INVALID_DATES');
    }

    const dias = calculateRentalDays(fechaInicio, fechaFin);
    if (dias < 0) {
      throw new AppError(
        'La fecha de fin no puede ser anterior a la fecha de inicio.',
        400,
        'INVALID_DATE_RANGE'
      );
    }

    const tarifaDiaria = round2(input.tarifaDiaria ?? vehiculo.tarifaDiaria);
    if (tarifaDiaria <= 0) {
      throw new AppError('La tarifa diaria debe ser mayor a cero.', 400, 'INVALID_RATE');
    }

    const montoAlquiler = calcularTotalAlquiler(dias, tarifaDiaria);
    const nextNum = (await contratoRepository.findLastId()) + 1;
    const codigo = `CT-${String(nextNum).padStart(4, '0')}`;

    const created = await contratoRepository.createWithVehicleLock({
      codigo,
      clienteId: cliente.id,
      vehiculoId: vehiculo.id,
      usuarioId: actorId,
      fechaInicio,
      fechaFin,
      dias,
      tarifaDiaria,
      montoAlquiler,
      observaciones: input.observaciones?.trim() || null
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CREAR_CONTRATO',
      entidad: 'Contrato',
      entidadId: created.codigo,
      detalle: {
        contratoId: created.id,
        cliente: cliente.nombresCompletos,
        vehiculo: vehiculo.placa,
        dias,
        tarifaDiaria,
        montoAlquiler
      },
      ip
    });

    return this.enriquecerContrato(created);
  }

  async cambiarEstado(
    id: number,
    nuevoEstado: 'VIGENTE' | 'FINALIZADO' | 'CANCELADO',
    actorId: number,
    ip: string
  ) {
    const existing = await contratoRepository.findById(id);
    if (!existing) {
      throw new AppError('Contrato no encontrado.', 404, 'NOT_FOUND');
    }

    if (nuevoEstado === 'VIGENTE' && existing.estado !== 'VIGENTE') {
      const vehiculo = await vehiculoRepository.findById(existing.vehiculoId);
      if (vehiculo && vehiculo.estado !== 'DISPONIBLE') {
        throw new AppError(
          `El vehículo ${vehiculo.placa} no está disponible para reactivar este contrato.`,
          409,
          'VEHICLE_UNAVAILABLE'
        );
      }
    }

    const updated = await contratoRepository.updateStatusWithVehicleSync(
      id,
      existing.vehiculoId,
      nuevoEstado
    );

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ACTUALIZAR_ESTADO_CONTRATO',
      entidad: 'Contrato',
      entidadId: updated.codigo,
      detalle: { estadoAnterior: existing.estado, estadoNuevo: nuevoEstado },
      ip
    });

    return this.enriquecerContrato(updated);
  }
}

export const contratoService = new ContratoService();
