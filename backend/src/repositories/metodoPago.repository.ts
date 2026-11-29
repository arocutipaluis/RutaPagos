import { getPrisma } from '../config/database.js';

export class MetodoPagoRepository {
  async findAll(onlyActive = false) {
    return getPrisma().metodoPago.findMany({
      where: onlyActive ? { activo: true } : undefined,
      orderBy: [{ orden: 'asc' }, { id: 'asc' }]
    });
  }

  async findById(id: number) {
    return getPrisma().metodoPago.findUnique({ where: { id } });
  }

  async findByCodigo(codigo: string) {
    return getPrisma().metodoPago.findUnique({ where: { codigo } });
  }

  async create(data: {
    codigo: string;
    nombre: string;
    requiereNroOperacion: boolean;
    orden?: number;
  }) {
    return getPrisma().metodoPago.create({ data });
  }

  async update(id: number, data: { nombre?: string; requiereNroOperacion?: boolean; activo?: boolean }) {
    return getPrisma().metodoPago.update({ where: { id }, data });
  }
}

export const metodoPagoRepository = new MetodoPagoRepository();
