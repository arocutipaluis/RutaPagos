import { getPrisma } from '../config/database.js';

export class VehiculoRepository {
  async findMany(filter: { estado?: string; search?: string }) {
    const prisma = getPrisma();
    const q = filter.search?.trim();
    return prisma.vehiculo.findMany({
      where: {
        ...(filter.estado ? { estado: filter.estado } : {}),
        ...(q
          ? {
              OR: [
                { placa: { contains: q } },
                { marca: { contains: q } },
                { modelo: { contains: q } }
              ]
            }
          : {})
      },
      orderBy: [{ estado: 'asc' }, { placa: 'asc' }]
    });
  }

  async findById(id: number) {
    return getPrisma().vehiculo.findUnique({ where: { id } });
  }

  async findByPlaca(placa: string) {
    return getPrisma().vehiculo.findUnique({ where: { placa } });
  }

  async create(data: {
    placa: string;
    marca: string;
    modelo: string;
    anio: number;
    color?: string | null;
    tarifaDiaria: number;
    estado?: string;
  }) {
    return getPrisma().vehiculo.create({ data });
  }

  async update(
    id: number,
    data: {
      placa?: string;
      marca?: string;
      modelo?: string;
      anio?: number;
      color?: string | null;
      tarifaDiaria?: number;
      estado?: string;
    }
  ) {
    return getPrisma().vehiculo.update({
      where: { id },
      data
    });
  }
}

export const vehiculoRepository = new VehiculoRepository();
