import { getPrisma } from '../config/database.js';

export class CierreCajaRepository {
  async create(data: {
    fecha: string;
    usuarioId: number;
    totalEsperado: number;
    totalContadoEfectivo: number;
    totalContadoGeneral: number;
    totalDiferencia: number;
    observaciones?: string | null;
    detalles: Array<{
      metodoPagoId: number;
      esperado: number;
      contado: number;
      diferencia: number;
    }>;
  }) {
    return getPrisma().cierreCaja.create({
      data: {
        fecha: data.fecha,
        usuarioId: data.usuarioId,
        totalEsperado: data.totalEsperado,
        totalContadoEfectivo: data.totalContadoEfectivo,
        totalContadoGeneral: data.totalContadoGeneral,
        totalDiferencia: data.totalDiferencia,
        observaciones: data.observaciones ?? null,
        detalles: {
          create: data.detalles
        }
      },
      include: {
        usuario: { select: { id: true, username: true, nombreCompleto: true } },
        detalles: {
          include: { metodoPago: true },
          orderBy: { metodoPago: { orden: 'asc' } }
        }
      }
    });
  }

  async countByFecha(fecha: string): Promise<number> {
    return getPrisma().cierreCaja.count({ where: { fecha } });
  }

  async findMany(limit = 30) {
    return getPrisma().cierreCaja.findMany({
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: {
        usuario: { select: { id: true, username: true, nombreCompleto: true } },
        detalles: {
          include: { metodoPago: true },
          orderBy: { metodoPago: { orden: 'asc' } }
        }
      }
    });
  }
}

export const cierreCajaRepository = new CierreCajaRepository();
