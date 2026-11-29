import { getPrisma } from '../config/database.js';
import { calcularResumenFinanciero } from '../domain/saldoCalculator.js';
import { contratoRepository } from '../repositories/contrato.repository.js';
import { metodoPagoRepository } from '../repositories/metodoPago.repository.js';
import { pagoRepository } from '../repositories/pago.repository.js';
import { limaDayRange, toLimaDateString } from '../utils/date.js';
import { fromCents, round2, toCents } from '../utils/money.js';

export interface FiltroReporteIngresos {
  desde?: string;
  hasta?: string;
  metodoPagoId?: number;
  clienteId?: number;
}

export class ReporteService {
  /**
   * RF-09: Reporte de ingresos por rango de fechas, método de pago y cliente (solo pagos vigentes).
   */
  async reporteIngresos(filtro: FiltroReporteIngresos) {
    const desdeDate = filtro.desde ? limaDayRange(filtro.desde).start : undefined;
    const hastaDate = filtro.hasta ? limaDayRange(filtro.hasta).end : undefined;

    const [metodos, pagos] = await Promise.all([
      metodoPagoRepository.findAll(false),
      pagoRepository.findMany({
        desde: desdeDate,
        hasta: hastaDate,
        metodoPagoId: filtro.metodoPagoId,
        clienteId: filtro.clienteId,
        soloVigentes: true
      })
    ]);

    const totalCents = pagos.reduce((acc, p) => acc + toCents(p.monto), 0);
    const alquilerYPenalidadesCents = pagos
      .filter((p) => p.tipo !== 'garantia')
      .reduce((acc, p) => acc + toCents(p.monto), 0);
    const garantiasCents = pagos
      .filter((p) => p.tipo === 'garantia')
      .reduce((acc, p) => acc + toCents(p.monto), 0);

    const totalesPorMetodo = metodos
      .filter((m) => !filtro.metodoPagoId || m.id === filtro.metodoPagoId)
      .map((m) => {
        const subset = pagos.filter((p) => p.metodoPagoId === m.id);
        const subtotalCents = subset.reduce((acc, p) => acc + toCents(p.monto), 0);
        return {
          metodoPagoId: m.id,
          codigo: m.codigo,
          nombre: m.nombre,
          cantidad: subset.length,
          total: round2(fromCents(subtotalCents))
        };
      });

    return {
      filtros: filtro,
      totalIngresos: round2(fromCents(totalCents)),
      totalAlquilerYPenalidades: round2(fromCents(alquilerYPenalidadesCents)),
      totalGarantiasRecibidas: round2(fromCents(garantiasCents)),
      cantidadPagos: pagos.length,
      totalesPorMetodo,
      pagos: pagos.map((p) => ({
        id: p.id,
        codigoConstancia: p.codigoConstancia,
        fechaPago: p.fechaPago,
        contratoId: p.contratoId,
        contratoCodigo: p.contrato.codigo,
        clienteId: p.contrato.cliente.id,
        clienteNombre: p.contrato.cliente.nombresCompletos,
        clienteDocumento: `${p.contrato.cliente.tipoDocumento} ${p.contrato.cliente.nroDocumento}`,
        vehiculoPlaca: p.contrato.vehiculo.placa,
        tipo: p.tipo,
        metodoNombre: p.metodoPago.nombre,
        nroOperacion: p.nroOperacion,
        monto: round2(p.monto),
        usuarioNombre: p.usuario.nombreCompleto
      }))
    };
  }

  /**
   * RF-16: Clientes y contratos con saldo pendiente, monto adeudado y antigüedad de la deuda en días.
   */
  async saldosPendientes(filtro: { clienteId?: number; search?: string } = {}) {
    const contratos = await contratoRepository.findMany({
      clienteId: filtro.clienteId,
      search: filtro.search
    });

    const items = contratos
      .filter((c) => c.estado !== 'CANCELADO')
      .map((c) => {
        const resumen = calcularResumenFinanciero({
          montoAlquiler: c.montoAlquiler,
          fechaInicio: c.fechaInicio,
          pagos: c.pagos,
          penalidades: c.penalidades,
          garantias: c.garantias
        });
        return {
          contratoId: c.id,
          contratoCodigo: c.codigo,
          estadoContrato: c.estado,
          clienteId: c.cliente.id,
          clienteNombre: c.cliente.nombresCompletos,
          clienteDocumento: `${c.cliente.tipoDocumento} ${c.cliente.nroDocumento}`,
          clienteTelefono: c.cliente.telefono,
          vehiculo: `${c.vehiculo.placa} · ${c.vehiculo.marca} ${c.vehiculo.modelo}`,
          fechaInicio: c.fechaInicio,
          fechaFin: c.fechaFin,
          totalExigible: resumen.totalExigible,
          totalPagado: resumen.totalPagado,
          saldoPendiente: resumen.saldoPendiente,
          garantiaRetenida: resumen.garantiaRetenida,
          ultimoPagoFecha: resumen.ultimoPagoFecha,
          diasAntiguedadDeuda: resumen.diasAntiguedadDeuda
        };
      })
      .filter((item) => item.saldoPendiente > 0)
      .sort((a, b) => {
        if (b.diasAntiguedadDeuda !== a.diasAntiguedadDeuda) {
          return b.diasAntiguedadDeuda - a.diasAntiguedadDeuda;
        }
        return b.saldoPendiente - a.saldoPendiente;
      });

    const totalPorCobrarCents = items.reduce((acc, i) => acc + toCents(i.saldoPendiente), 0);

    return {
      cantidadContratosConSaldo: items.length,
      totalPorCobrar: round2(fromCents(totalPorCobrarCents)),
      items
    };
  }

  /**
   * Indicadores operativos del día para la barra/vista inicial (sin datos inventados).
   */
  async resumenOperativo() {
    const prisma = getPrisma();
    const hoy = toLimaDateString();
    const { start, end } = limaDayRange(hoy);

    const [contratosVigentes, vehiculosDisponibles, pagosHoy, saldos] = await Promise.all([
      prisma.contrato.count({ where: { estado: 'VIGENTE' } }),
      prisma.vehiculo.count({ where: { estado: 'DISPONIBLE' } }),
      pagoRepository.findMany({ desde: start, hasta: end, soloVigentes: true }),
      this.saldosPendientes()
    ]);

    const ingresosHoyCents = pagosHoy.reduce((acc, p) => acc + toCents(p.monto), 0);

    return {
      fecha: hoy,
      contratosVigentes,
      vehiculosDisponibles,
      pagosRegistradosHoy: pagosHoy.length,
      ingresosHoy: round2(fromCents(ingresosHoyCents)),
      contratosConSaldoPendiente: saldos.cantidadContratosConSaldo,
      totalPorCobrar: saldos.totalPorCobrar
    };
  }
}

export const reporteService = new ReporteService();
