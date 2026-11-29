import { AppError } from '../errors/AppError.js';
import { vehiculoRepository } from '../repositories/vehiculo.repository.js';
import { round2 } from '../utils/money.js';
import { bitacoraService } from './bitacora.service.js';

export class VehiculoService {
  async listar(filter: { estado?: string; search?: string }) {
    return vehiculoRepository.findMany(filter);
  }

  async obtenerPorId(id: number) {
    const vehiculo = await vehiculoRepository.findById(id);
    if (!vehiculo) {
      throw new AppError('Vehículo no encontrado.', 404, 'NOT_FOUND');
    }
    return vehiculo;
  }

  async crear(
    input: {
      placa: string;
      marca: string;
      modelo: string;
      anio: number;
      color?: string | null;
      tarifaDiaria: number;
      estado?: 'DISPONIBLE' | 'ALQUILADO' | 'MANTENIMIENTO';
    },
    actorId: number,
    ip: string
  ) {
    const placa = input.placa.trim().toUpperCase();
    const dup = await vehiculoRepository.findByPlaca(placa);
    if (dup) {
      throw new AppError(`Ya existe un vehículo registrado con la placa ${placa}.`, 409, 'DUPLICATE_PLATE');
    }

    const created = await vehiculoRepository.create({
      placa,
      marca: input.marca.trim(),
      modelo: input.modelo.trim(),
      anio: input.anio,
      color: input.color ? input.color.trim() : null,
      tarifaDiaria: round2(input.tarifaDiaria),
      estado: input.estado ?? 'DISPONIBLE'
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CREAR_VEHICULO',
      entidad: 'Vehiculo',
      entidadId: created.id,
      detalle: { placa: created.placa, modelo: `${created.marca} ${created.modelo}`, tarifaDiaria: created.tarifaDiaria },
      ip
    });

    return created;
  }

  async actualizar(
    id: number,
    input: {
      placa?: string;
      marca?: string;
      modelo?: string;
      anio?: number;
      color?: string | null;
      tarifaDiaria?: number;
      estado?: 'DISPONIBLE' | 'ALQUILADO' | 'MANTENIMIENTO';
    },
    actorId: number,
    ip: string
  ) {
    const existing = await vehiculoRepository.findById(id);
    if (!existing) {
      throw new AppError('Vehículo no encontrado.', 404, 'NOT_FOUND');
    }

    const placaFinal = input.placa ? input.placa.trim().toUpperCase() : undefined;
    if (placaFinal && placaFinal !== existing.placa) {
      const dup = await vehiculoRepository.findByPlaca(placaFinal);
      if (dup) {
        throw new AppError(`La placa ${placaFinal} ya está registrada.`, 409, 'DUPLICATE_PLATE');
      }
    }

    const updated = await vehiculoRepository.update(id, {
      ...(placaFinal ? { placa: placaFinal } : {}),
      ...(input.marca ? { marca: input.marca.trim() } : {}),
      ...(input.modelo ? { modelo: input.modelo.trim() } : {}),
      ...(input.anio ? { anio: input.anio } : {}),
      ...(input.color !== undefined ? { color: input.color ? input.color.trim() : null } : {}),
      ...(input.tarifaDiaria !== undefined ? { tarifaDiaria: round2(input.tarifaDiaria) } : {}),
      ...(input.estado ? { estado: input.estado } : {})
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ACTUALIZAR_VEHICULO',
      entidad: 'Vehiculo',
      entidadId: id,
      detalle: { placa: updated.placa, tarifaDiaria: updated.tarifaDiaria, estado: updated.estado },
      ip
    });

    return updated;
  }
}

export const vehiculoService = new VehiculoService();
