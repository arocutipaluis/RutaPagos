import { bitacoraRepository, type CreateBitacoraInput, type ListBitacoraFilter } from '../repositories/bitacora.repository.js';
import { parseOptionalDateRange } from '../utils/date.js';

export class BitacoraService {
  async registrar(input: CreateBitacoraInput): Promise<void> {
    await bitacoraRepository.create(input);
  }

  async listar(params: {
    desde?: string;
    hasta?: string;
    usuarioId?: number;
    entidad?: string;
    accion?: string;
    limit?: number;
  }) {
    const { desdeDate, hastaDate } = parseOptionalDateRange(params.desde, params.hasta);
    const filter: ListBitacoraFilter = {
      usuarioId: params.usuarioId,
      entidad: params.entidad,
      accion: params.accion,
      limit: params.limit,
      desde: desdeDate,
      hasta: hastaDate
    };

    const rows = await bitacoraRepository.findMany(filter);
    return rows.map((row) => {
      let detalleObj: unknown = row.detalle;
      try {
        detalleObj = JSON.parse(row.detalle);
      } catch {
        // mantener como texto plano si no es JSON
      }
      return {
        id: row.id,
        accion: row.accion,
        entidad: row.entidad,
        entidadId: row.entidadId,
        detalle: detalleObj,
        detalleTexto: row.detalle,
        ip: row.ip,
        fechaHora: row.fechaHora,
        usuario: row.usuario
      };
    });
  }
}

export const bitacoraService = new BitacoraService();
