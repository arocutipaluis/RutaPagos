import { getPrisma } from '../config/database.js';

const pagoFullInclude = {
  contrato: {
    include: {
      cliente: true,
      vehiculo: true,
      pagos: true,
      penalidades: true,
      garantias: true
    }
  },
  metodoPago: true,
  usuario: {
    select: { id: true, username: true, nombreCompleto: true, rol: true }
  },
  usuarioAnulacion: {
    select: { id: true, username: true, nombreCompleto: true }
  },
  garantia: true
};

/**
 * Repositorio de Pagos — Cumple estrictamente RNF-03:
 * NO implementa ni permite eliminacion fisica (DELETE). Solo anulacion logica.
 */
export class PagoRepository {
  async findMany(filter: {
    contratoId?: number;
    clienteId?: number;
    metodoPagoId?: number;
    desde?: Date;
    hasta?: Date;
    soloVigentes?: boolean;
    tipo?: string;
  }) {
    return getPrisma().pago.findMany({
      where: {
        ...(filter.contratoId ? { contratoId: filter.contratoId } : {}),
        ...(filter.clienteId ? { contrato: { clienteId: filter.clienteId } } : {}),
        ...(filter.metodoPagoId ? { metodoPagoId: filter.metodoPagoId } : {}),
        ...(filter.soloVigentes ? { anulado: false } : {}),
        ...(filter.tipo ? { tipo: filter.tipo } : {}),
        ...(filter.desde || filter.hasta
          ? {
              fechaPago: {
                ...(filter.desde ? { gte: filter.desde } : {}),
                ...(filter.hasta ? { lte: filter.hasta } : {})
              }
            }
          : {})
      },
      include: {
        contrato: {
          include: {
            cliente: { select: { id: true, nombresCompletos: true, tipoDocumento: true, nroDocumento: true } },
            vehiculo: { select: { id: true, placa: true, marca: true, modelo: true } }
          }
        },
        metodoPago: true,
        usuario: { select: { id: true, username: true, nombreCompleto: true } },
        usuarioAnulacion: { select: { id: true, username: true, nombreCompleto: true } },
        garantia: true
      },
      orderBy: [{ fechaPago: 'desc' }, { id: 'desc' }]
    });
  }

  async findById(id: number) {
    return getPrisma().pago.findUnique({
      where: { id },
      include: pagoFullInclude
    });
  }

  async findByNroOperacion(nroOperacionNormalizado: string) {
    // Búsqueda case-insensitive compatible con SQLite (AUD-05)
    const rows = await getPrisma().pago.findMany({
      where: {
        nroOperacion: { not: null }
      },
      include: {
        contrato: {
          select: {
            id: true,
            codigo: true,
            cliente: { select: { nombresCompletos: true } }
          }
        },
        metodoPago: true
      },
      orderBy: { fechaPago: 'desc' }
    });
    const target = nroOperacionNormalizado.trim().toUpperCase().replace(/\s+/g, '');
    return rows.filter(
      (r) => r.nroOperacion && r.nroOperacion.trim().toUpperCase().replace(/\s+/g, '') === target
    );
  }

  async findLastId(): Promise<number> {
    const last = await getPrisma().pago.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true }
    });
    return last?.id ?? 0;
  }

  async anularLogicamente(
    id: number,
    data: {
      motivoAnulacion: string;
      usuarioAnulacionId: number;
      fechaAnulacion: Date;
    }
  ) {
    return getPrisma().pago.update({
      where: { id },
      data: {
        anulado: true,
        motivoAnulacion: data.motivoAnulacion,
        usuarioAnulacionId: data.usuarioAnulacionId,
        fechaAnulacion: data.fechaAnulacion
      },
      include: pagoFullInclude
    });
  }
}

export const pagoRepository = new PagoRepository();
