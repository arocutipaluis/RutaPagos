import { calcularCierreCaja } from '../domain/cierreCajaCalculator.js';
import { AppError } from '../errors/AppError.js';
import { cierreCajaRepository } from '../repositories/cierreCaja.repository.js';
import { metodoPagoRepository } from '../repositories/metodoPago.repository.js';
import { pagoRepository } from '../repositories/pago.repository.js';
import { limaDayRange, toLimaDateString } from '../utils/date.js';
import { bitacoraService } from './bitacora.service.js';

export class CierreCajaService {
  async obtenerResumenDia(fechaRaw?: string) {
    const fecha = fechaRaw && /^\d{4}-\d{2}-\d{2}$/.test(fechaRaw) ? fechaRaw : toLimaDateString();
    const { start, end } = limaDayRange(fecha);

    const [metodos, pagosDelDia, cierresPreviosDelDia] = await Promise.all([
      metodoPagoRepository.findAll(true),
      pagoRepository.findMany({ desde: start, hasta: end }),
      cierreCajaRepository.countByFecha(fecha)
    ]);

    const efectivoMetodo = metodos.find((m) => m.codigo === 'efectivo');
    const esperadoEfectivo = pagosDelDia
      .filter((p) => !p.anulado && efectivoMetodo && p.metodoPagoId === efectivoMetodo.id)
      .reduce((acc, p) => acc + p.monto, 0);

    const calculo = calcularCierreCaja({
      metodos,
      pagos: pagosDelDia,
      efectivoContado: esperadoEfectivo
    });

    const cantidadVigentes = pagosDelDia.filter((p) => !p.anulado).length;
    const cantidadAnulados = pagosDelDia.filter((p) => p.anulado).length;

    return {
      fecha,
      ...calculo,
      cantidadPagosVigentes: cantidadVigentes,
      cantidadPagosAnulados: cantidadAnulados,
      cierresPreviosDelDia,
      yaExisteCierreFecha: cierresPreviosDelDia > 0,
      pagosDelDia
    };
  }

  async registrarCierre(
    input: {
      fecha?: string;
      efectivoContado: number;
      contadosPorMetodo?: Record<string, number>;
      observaciones?: string | null;
    },
    actorId: number,
    ip: string
  ) {
    if (!Number.isFinite(input.efectivoContado) || input.efectivoContado < 0) {
      throw new AppError('El monto de efectivo contado no puede ser negativo.', 400, 'INVALID_AMOUNT');
    }

    const fecha = input.fecha && /^\d{4}-\d{2}-\d{2}$/.test(input.fecha) ? input.fecha : toLimaDateString();
    const { start, end } = limaDayRange(fecha);

    const [metodos, pagosDelDia] = await Promise.all([
      metodoPagoRepository.findAll(true),
      pagoRepository.findMany({ desde: start, hasta: end })
    ]);

    const contadosNumericos: Record<number, number> = {};
    if (input.contadosPorMetodo) {
      for (const [k, v] of Object.entries(input.contadosPorMetodo)) {
        const idNum = Number(k);
        if (Number.isInteger(idNum) && typeof v === 'number' && v >= 0) {
          contadosNumericos[idNum] = v;
        }
      }
    }

    const calculo = calcularCierreCaja({
      metodos,
      pagos: pagosDelDia,
      efectivoContado: input.efectivoContado,
      contadosPorMetodo: contadosNumericos
    });

    const cierre = await cierreCajaRepository.create({
      fecha,
      usuarioId: actorId,
      totalEsperado: calculo.totalEsperado,
      totalContadoEfectivo: calculo.totalContadoEfectivo,
      totalContadoGeneral: calculo.totalContadoGeneral,
      totalDiferencia: calculo.totalDiferencia,
      observaciones: input.observaciones?.trim() || null,
      detalles: calculo.detalles.map((d) => ({
        metodoPagoId: d.metodoPagoId,
        esperado: d.esperado,
        contado: d.contado,
        diferencia: d.diferencia
      }))
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CIERRE_CAJA',
      entidad: 'CierreCaja',
      entidadId: cierre.id,
      detalle: {
        fecha,
        totalEsperado: calculo.totalEsperado,
        totalContadoEfectivo: calculo.totalContadoEfectivo,
        totalDiferencia: calculo.totalDiferencia,
        alertaDiferencia: calculo.alertaDiferencia
      },
      ip
    });

    return {
      cierre,
      alertaDiferencia: calculo.alertaDiferencia
    };
  }

  async listarHistorial(limit = 30) {
    return cierreCajaRepository.findMany(limit);
  }
}

export const cierreCajaService = new CierreCajaService();
