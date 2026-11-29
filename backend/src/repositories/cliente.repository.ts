import { getPrisma } from '../config/database.js';

export class ClienteRepository {
  async findMany(search?: string) {
    const prisma = getPrisma();
    const q = search?.trim();
    return prisma.cliente.findMany({
      where: q
        ? {
            OR: [
              { nroDocumento: { contains: q } },
              { nombresCompletos: { contains: q } },
              { telefono: { contains: q } },
              { licenciaConducir: { contains: q } }
            ]
          }
        : undefined,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        _count: {
          select: { contratos: true }
        }
      }
    });
  }

  async findById(id: number) {
    return getPrisma().cliente.findUnique({
      where: { id },
      include: {
        contratos: {
          orderBy: { createdAt: 'desc' },
          include: { vehiculo: true }
        }
      }
    });
  }

  async findByDocumento(nroDocumento: string) {
    return getPrisma().cliente.findMany({
      where: { nroDocumento }
    });
  }

  async create(data: {
    tipoDocumento: string;
    nroDocumento: string;
    nombresCompletos: string;
    telefono: string;
    licenciaConducir: string;
    correo?: string | null;
    consentimientoDatos: boolean;
    fechaConsentimiento: Date;
  }) {
    return getPrisma().cliente.create({ data });
  }

  async update(
    id: number,
    data: {
      tipoDocumento?: string;
      nroDocumento?: string;
      nombresCompletos?: string;
      telefono?: string;
      licenciaConducir?: string;
      correo?: string | null;
    }
  ) {
    return getPrisma().cliente.update({
      where: { id },
      data
    });
  }
}

export const clienteRepository = new ClienteRepository();
