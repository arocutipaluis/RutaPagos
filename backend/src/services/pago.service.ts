import { getPrisma } from '../config/database.js';
import { calcularResumenFinanciero } from '../domain/saldoCalculator.js';
import { AppError } from '../errors/AppError.js';
import { contratoRepository } from '../repositories/contrato.repository.js';
import { metodoPagoRepository } from '../repositories/metodoPago.repository.js';
import { pagoRepository } from '../repositories/pago.repository.js';
import { limaDayRange } from '../utils/date.js';
import { round2 } from '../utils/money.js';
import { bitacoraService } from './bitacora.service.js';

export interface RegistrarPagoInput {
  contratoId: number;
  metodoPagoId: number;
  tipo: 'adelanto' | 'saldo' | 'garantia' | 'penalidad';
  monto: number;
  fechaPago?: string;
  nroOperacion?: string | null;
  observacion?: string | null;
  confirmarOperacionRepetida?: boolean;
}

export class PagoService {
  async listarMetodosPago(onlyActive = false) {
    return metodoPagoRepository.findAll(onlyActive);
  }

  async crearMetodoPago(
    input: { codigo: string; nombre: string; requiereNroOperacion: boolean },
    actorId: number,
    ip: string
  ) {
    const codigo = input.codigo.trim().toLowerCase().replace(/\s+/g, '_');
    const existing = await metodoPagoRepository.findByCodigo(codigo);
    if (existing) {
      throw new AppError(`El método de pago "${codigo}" ya existe.`, 409, 'DUPLICATE_METHOD');
    }
    const all = await metodoPagoRepository.findAll();
    const created = await metodoPagoRepository.create({
      codigo,
      nombre: input.nombre.trim(),
      requiereNroOperacion: input.requiereNroOperacion,
      orden: all.length + 1
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CREAR_METODO_PAGO',
      entidad: 'MetodoPago',
      entidadId: created.id,
      detalle: { codigo: created.codigo, nombre: created.nombre },
      ip
    });

    return created;
  }

  async verificarNroOperacion(nroOperacion: string) {
    const clean = nroOperacion.trim();
    if (!clean) {
      return { repetido: false, coincidencias: [] };
    }
    const coincidencias = await pagoRepository.findByNroOperacion(clean);
    return {
      repetido: coincidencias.length > 0,
      coincidencias: coincidencias.map((c) => ({
        id: c.id,
        codigoConstancia: c.codigoConstancia,
        contratoCodigo: c.contrato.codigo,
        cliente: c.contrato.cliente.nombresCompletos,
        metodo: c.metodoPago.nombre,
        monto: c.monto,
        fechaPago: c.fechaPago,
        anulado: c.anulado
      }))
    };
  }

  async listar(params: {
    contratoId?: number;
    clienteId?: number;
    metodoPagoId?: number;
    desde?: string;
    hasta?: string;
    soloVigentes?: boolean;
    tipo?: string;
  }) {
    return pagoRepository.findMany({
      contratoId: params.contratoId,
      clienteId: params.clienteId,
      metodoPagoId: params.metodoPagoId,
      desde: params.desde ? limaDayRange(params.desde).start : undefined,
      hasta: params.hasta ? limaDayRange(params.hasta).end : undefined,
      soloVigentes: params.soloVigentes,
      tipo: params.tipo
    });
  }

  async obtenerPorId(id: number) {
    const pago = await pagoRepository.findById(id);
    if (!pago) {
      throw new AppError('Pago no encontrado.', 404, 'NOT_FOUND');
    }
    return pago;
  }

  async registrar(input: RegistrarPagoInput, actorId: number, ip: string) {
    const monto = round2(input.monto);
    if (!Number.isFinite(monto) || monto <= 0) {
      throw new AppError('El monto del pago debe ser mayor a cero.', 400, 'INVALID_AMOUNT');
    }

    const contrato = await contratoRepository.findById(input.contratoId);
    if (!contrato) {
      throw new AppError('El contrato seleccionado no existe.', 404, 'CONTRACT_NOT_FOUND');
    }
    if (contrato.estado === 'CANCELADO') {
      throw new AppError('No se pueden registrar pagos sobre un contrato cancelado.', 400, 'CONTRACT_CANCELLED');
    }

    const metodo = await metodoPagoRepository.findById(input.metodoPagoId);
    if (!metodo || !metodo.activo) {
      throw new AppError('El método de pago seleccionado no está disponible.', 400, 'INVALID_PAYMENT_METHOD');
    }

    const nroOperacion = input.nroOperacion?.trim() || null;
    if (metodo.requiereNroOperacion && !nroOperacion) {
      throw new AppError(
        `El método "${metodo.nombre}" requiere ingresar el N.° de operación.`,
        400,
        'OPERATION_NUMBER_REQUIRED'
      );
    }

    // RF-14: Verificar N.° de operación repetido
    let coincidenciasOperacion: Awaited<ReturnType<typeof pagoRepository.findByNroOperacion>> = [];
    if (nroOperacion) {
      coincidenciasOperacion = await pagoRepository.findByNroOperacion(nroOperacion);
      if (coincidenciasOperacion.length > 0 && !input.confirmarOperacionRepetida) {
        const primero = coincidenciasOperacion[0];
        throw new AppError(
          `El N.° de operación "${nroOperacion}" ya fue usado en el contrato ${primero.contrato.codigo} (${primero.metodoPago.nombre}, S/ ${primero.monto.toFixed(2)}). Corrígelo o confirma explícitamente para continuar.`,
          409,
          'DUPLICATE_OPERATION_NUMBER',
          {
            coincidencias: coincidenciasOperacion.map((c) => ({
              id: c.id,
              codigoConstancia: c.codigoConstancia,
              contratoCodigo: c.contrato.codigo,
              cliente: c.contrato.cliente.nombresCompletos,
              metodo: c.metodoPago.nombre,
              monto: c.monto,
              fechaPago: c.fechaPago,
              anulado: c.anulado
            }))
          }
        );
      }
    }

    const fechaPago = input.fechaPago ? new Date(input.fechaPago) : new Date();
    if (Number.isNaN(fechaPago.getTime())) {
      throw new AppError('La fecha de pago ingresada no es válida.', 400, 'INVALID_DATE');
    }

    const nextNum = (await pagoRepository.findLastId()) + 1;
    const codigoConstancia = `CP-${String(nextNum).padStart(4, '0')}`;

    const prisma = getPrisma();
    const pagoCreado = await prisma.$transaction(async (tx) => {
      const pago = await tx.pago.create({
        data: {
          codigoConstancia,
          contratoId: contrato.id,
          metodoPagoId: metodo.id,
          usuarioId: actorId,
          tipo: input.tipo,
          monto,
          fechaPago,
          nroOperacion,
          observacion: input.observacion?.trim() || null
        },
        include: {
          metodoPago: true,
          usuario: { select: { id: true, username: true, nombreCompleto: true } }
        }
      });

      // RF-08: Si el tipo es garantia, registrar custodia automatica RETENIDA
      if (input.tipo === 'garantia') {
        await tx.garantia.create({
          data: {
            contratoId: contrato.id,
            pagoId: pago.id,
            monto,
            estado: 'RETENIDA',
            fechaRetencion: fechaPago,
            usuarioRetencionId: actorId
          }
        });
      }

      // RF-08: Si se cobra una penalidad y no existen penalidades pendientes suficientes, registrar el cargo de penalidad correspondiente
      if (input.tipo === 'penalidad') {
        const penalidadesPendientes = await tx.penalidad.findMany({
          where: { contratoId: contrato.id, estado: 'PENDIENTE' },
          orderBy: { fechaRegistro: 'asc' }
        });
        const sumaPendientes = penalidadesPendientes.reduce((acc, p) => acc + p.monto, 0);
        if (penalidadesPendientes.length === 0) {
          await tx.penalidad.create({
            data: {
              contratoId: contrato.id,
              concepto: input.observacion?.trim() || 'Penalidad / cobro adicional',
              monto,
              fechaRegistro: fechaPago,
              estado: 'PAGADA',
              usuarioId: actorId,
              observacion: `Cobro registrado en constancia ${codigoConstancia}`
            }
          });
        } else if (monto >= sumaPendientes) {
          await tx.penalidad.updateMany({
            where: { contratoId: contrato.id, estado: 'PENDIENTE' },
            data: { estado: 'PAGADA' }
          });
        }
      }

      return pago;
    });

    // Recalcular saldo actualizado del contrato (RF-02)
    const contratoActualizado = await contratoRepository.findById(contrato.id);
    const resumenFinanciero = calcularResumenFinanciero({
      montoAlquiler: contratoActualizado!.montoAlquiler,
      fechaInicio: contratoActualizado!.fechaInicio,
      pagos: contratoActualizado!.pagos,
      penalidades: contratoActualizado!.penalidades,
      garantias: contratoActualizado!.garantias
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'REGISTRO_PAGO',
      entidad: 'Pago',
      entidadId: pagoCreado.codigoConstancia,
      detalle: {
        pagoId: pagoCreado.id,
        contrato: contrato.codigo,
        tipo: pagoCreado.tipo,
        metodo: metodo.nombre,
        monto: pagoCreado.monto,
        nroOperacion: pagoCreado.nroOperacion,
        operacionRepetidaConfirmada: Boolean(input.confirmarOperacionRepetida && coincidenciasOperacion.length > 0),
        saldoPendienteResultante: resumenFinanciero.saldoPendiente
      },
      ip
    });

    return {
      pago: pagoCreado,
      contratoCodigo: contrato.codigo,
      resumenFinanciero
    };
  }

  /**
   * Anulación lógica estricta (RF-10, RNF-03): solo Administrador, con motivo obligatorio y recálculo de saldo.
   */
  async anular(pagoId: number, motivo: string, actorId: number, ip: string) {
    const motivoLimpio = motivo.trim();
    if (motivoLimpio.length < 5) {
      throw new AppError(
        'Debe especificar un motivo de anulación de al menos 5 caracteres.',
        400,
        'REASON_REQUIRED'
      );
    }

    const existente = await pagoRepository.findById(pagoId);
    if (!existente) {
      throw new AppError('Pago no encontrado.', 404, 'NOT_FOUND');
    }
    if (existente.anulado) {
      throw new AppError('Este pago ya fue anulado anteriormente.', 400, 'ALREADY_VOIDED');
    }

    const anulado = await pagoRepository.anularLogicamente(pagoId, {
      motivoAnulacion: motivoLimpio,
      usuarioAnulacionId: actorId,
      fechaAnulacion: new Date()
    });

    // Recalcular saldo actualizado del contrato tras la anulación (RF-02, RF-10)
    const contratoActualizado = await contratoRepository.findById(existente.contratoId);
    const resumenFinanciero = calcularResumenFinanciero({
      montoAlquiler: contratoActualizado!.montoAlquiler,
      fechaInicio: contratoActualizado!.fechaInicio,
      pagos: contratoActualizado!.pagos,
      penalidades: contratoActualizado!.penalidades,
      garantias: contratoActualizado!.garantias
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ANULACION_PAGO',
      entidad: 'Pago',
      entidadId: anulado.codigoConstancia,
      detalle: {
        pagoId: anulado.id,
        contrato: anulado.contrato.codigo,
        monto: anulado.monto,
        motivoAnulacion: motivoLimpio,
        saldoPendienteResultante: resumenFinanciero.saldoPendiente
      },
      ip
    });

    return {
      pago: anulado,
      resumenFinanciero
    };
  }
}

export const pagoService = new PagoService();
