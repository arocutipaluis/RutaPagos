import { getPrisma } from '../config/database.js';

const contratoFullInclude = {
  cliente: true,
  vehiculo: true,
  usuario: {
    select: { id: true, username: true, nombreCompleto: true, rol: true }
  },
  pagos: {
    orderBy: [{ fechaPago: 'desc' as const }, { id: 'desc' as const }],
    include: {
      metodoPago: true,
      usuario: { select: { id: true, username: true, nombreCompleto: true } },
      usuarioAnulacion: { select: { id: true, username: true, nombreCompleto: true } }
    }
  },
  garantias: {
    orderBy: { fechaRetencion: 'desc' as const },
    include: {
      usuarioRetencion: { select: { id: true, username: true, nombreCompleto: true } },
      usuarioDevolucion: { select: { id: true, username: true, nombreCompleto: true } },
      pago: { select: { id: true, codigoConstancia: true, anulado: true } }
    }
  },
  penalidades: {
    orderBy: { fechaRegistro: 'desc' as const },
    include: {
      usuario: { select: { id: true, username: true, nombreCompleto: true } }
    }
  }
};

export class ContratoRepository {
  async findMany(filter: { estado?: string; clienteId?: number; search?: string }) {
    const prisma = getPrisma();
    const q = filter.search?.trim();
    return prisma.contrato.findMany({
      where: {
        ...(filter.estado ? { estado: filter.estado } : {}),
        ...(filter.clienteId ? { clienteId: filter.clienteId } : {}),
        ...(q
          ? {
              OR: [
                { codigo: { contains: q } },
                { cliente: { nombresCompletos: { contains: q } } },
                { cliente: { nroDocumento: { contains: q } } },
                { vehiculo: { placa: { contains: q } } }
              ]
            }
          : {})
      },
      include: contratoFullInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
    });
  }

  async findById(id: number) {
    return getPrisma().contrato.findUnique({
      where: { id },
      include: contratoFullInclude
    });
  }

  async findLastId(): Promise<number> {
    const last = await getPrisma().contrato.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true }
    });
    return last?.id ?? 0;
  }

  async createWithVehicleLock(data: {
    codigo: string;
    clienteId: number;
    vehiculoId: number;
    usuarioId: number;
    fechaInicio: Date;
    fechaFin: Date;
    dias: number;
    tarifaDiaria: number;
    montoAlquiler: number;
    observaciones?: string | null;
  }) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      await tx.vehiculo.update({
        where: { id: data.vehiculoId },
        data: { estado: 'ALQUILADO' }
      });

      return tx.contrato.create({
        data: {
          ...data,
          estado: 'VIGENTE'
        },
        include: contratoFullInclude
      });
    });
  }

  async updateStatusWithVehicleSync(id: number, vehiculoId: number, nuevoEstado: string) {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
      const updated = await tx.contrato.update({
        where: { id },
        data: { estado: nuevoEstado },
        include: contratoFullInclude
      });

      if (nuevoEstado === 'FINALIZADO' || nuevoEstado === 'CANCELADO') {
        await tx.vehiculo.update({
          where: { id: vehiculoId },
          data: { estado: 'DISPONIBLE' }
        });
      }

      return updated;
    });
  }
}

export const contratoRepository = new ContratoRepository();
