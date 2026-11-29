import { getPrisma } from '../config/database.js';

export interface CreateBitacoraInput {
  usuarioId?: number | null;
  accion: string;
  entidad: string;
  entidadId?: string | number | null;
  detalle: Record<string, unknown> | string;
  ip?: string;
}

export interface ListBitacoraFilter {
  desde?: Date;
  hasta?: Date;
  usuarioId?: number;
  entidad?: string;
  accion?: string;
  limit?: number;
}

/**
 * Repositorio estrictamente de solo insercion y consulta (inmutable, RF-13).
 * No expone metodos update ni delete.
 */
export class BitacoraRepository {
  async create(input: CreateBitacoraInput) {
    const prisma = getPrisma();
    return prisma.bitacora.create({
      data: {
        usuarioId: input.usuarioId ?? null,
        accion: input.accion,
        entidad: input.entidad,
        entidadId: input.entidadId !== undefined && input.entidadId !== null ? String(input.entidadId) : null,
        detalle: typeof input.detalle === 'string' ? input.detalle : JSON.stringify(input.detalle),
        ip: input.ip || '127.0.0.1'
      }
    });
  }

  async findMany(filter: ListBitacoraFilter) {
    const prisma = getPrisma();
    return prisma.bitacora.findMany({
      where: {
        ...(filter.usuarioId ? { usuarioId: filter.usuarioId } : {}),
        ...(filter.entidad ? { entidad: filter.entidad } : {}),
        ...(filter.accion ? { accion: { contains: filter.accion } } : {}),
        ...(filter.desde || filter.hasta
          ? {
              fechaHora: {
                ...(filter.desde ? { gte: filter.desde } : {}),
                ...(filter.hasta ? { lte: filter.hasta } : {})
              }
            }
          : {})
      },
      include: {
        usuario: {
          select: {
            id: true,
            username: true,
            nombreCompleto: true,
            rol: true
          }
        }
      },
      orderBy: [{ fechaHora: 'desc' }, { id: 'desc' }],
      take: filter.limit ?? 200
    });
  }
}

export const bitacoraRepository = new BitacoraRepository();
