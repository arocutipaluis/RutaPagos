import { getPrisma } from '../config/database.js';

export class GarantiaPenalidadRepository {
  async findGarantiasByContrato(contratoId: number) {
    return getPrisma().garantia.findMany({
      where: { contratoId },
      include: {
        usuarioRetencion: { select: { id: true, username: true, nombreCompleto: true } },
        usuarioDevolucion: { select: { id: true, username: true, nombreCompleto: true } },
        pago: { select: { id: true, codigoConstancia: true, anulado: true } }
      },
      orderBy: { fechaRetencion: 'desc' }
    });
  }

  async findGarantiaById(id: number) {
    return getPrisma().garantia.findUnique({
      where: { id },
      include: {
        contrato: { select: { id: true, codigo: true } },
        usuarioRetencion: { select: { id: true, username: true, nombreCompleto: true } },
        usuarioDevolucion: { select: { id: true, username: true, nombreCompleto: true } }
      }
    });
  }

  async marcarGarantiaDevuelta(
    id: number,
    data: { usuarioDevolucionId: number; fechaDevolucion: Date; observacionDevolucion?: string | null }
  ) {
    return getPrisma().garantia.update({
      where: { id },
      data: {
        estado: 'DEVUELTA',
        usuarioDevolucionId: data.usuarioDevolucionId,
        fechaDevolucion: data.fechaDevolucion,
        observacionDevolucion: data.observacionDevolucion ?? null
      },
      include: {
        contrato: { select: { id: true, codigo: true } },
        usuarioRetencion: { select: { id: true, username: true, nombreCompleto: true } },
        usuarioDevolucion: { select: { id: true, username: true, nombreCompleto: true } }
      }
    });
  }

  async createPenalidad(data: {
    contratoId: number;
    concepto: string;
    monto: number;
    usuarioId: number;
    observacion?: string | null;
    estado?: string;
  }) {
    return getPrisma().penalidad.create({
      data: {
        contratoId: data.contratoId,
        concepto: data.concepto,
        monto: data.monto,
        usuarioId: data.usuarioId,
        observacion: data.observacion ?? null,
        estado: data.estado ?? 'PENDIENTE'
      },
      include: {
        usuario: { select: { id: true, username: true, nombreCompleto: true } }
      }
    });
  }

  async findPenalidadById(id: number) {
    return getPrisma().penalidad.findUnique({
      where: { id },
      include: { contrato: { select: { id: true, codigo: true } } }
    });
  }

  async actualizarEstadoPenalidad(id: number, estado: string) {
    return getPrisma().penalidad.update({
      where: { id },
      data: { estado }
    });
  }
}

export const garantiaPenalidadRepository = new GarantiaPenalidadRepository();
