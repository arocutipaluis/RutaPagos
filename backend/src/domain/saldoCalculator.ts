import { daysSince } from '../utils/date.js';
import { fromCents, round2, toCents } from '../utils/money.js';

export interface PagoFinancieroInput {
  tipo: string; // adelanto | saldo | garantia | penalidad
  monto: number;
  anulado: boolean;
  fechaPago: Date;
}

export interface PenalidadFinancieraInput {
  monto: number;
  estado: string; // PENDIENTE | PAGADA | ANULADA
}

export interface GarantiaFinancieraInput {
  monto: number;
  estado: string; // RETENIDA | DEVUELTA
}

export interface ResumenFinancieroContrato {
  montoAlquiler: number;
  totalPenalidades: number;
  totalExigible: number;
  totalPagado: number;
  saldoPendiente: number;
  excedentePagado: number;
  garantiaRetenida: number;
  garantiaDevuelta: number;
  ultimoPagoFecha: Date | null;
  diasAntiguedadDeuda: number;
}

/**
 * Calcula el total base del contrato: dias * tarifaDiaria (RF-07).
 */
export function calcularTotalAlquiler(dias: number, tarifaDiaria: number): number {
  if (!Number.isInteger(dias) || dias <= 0) {
    throw new Error('La cantidad de días del contrato debe ser un entero mayor a cero.');
  }
  if (!Number.isFinite(tarifaDiaria) || tarifaDiaria <= 0) {
    throw new Error('La tarifa diaria debe ser mayor a cero.');
  }
  return fromCents(dias * toCents(tarifaDiaria));
}

/**
 * Motor puro de cálculo financiero por contrato (RF-02, RF-08, RF-10, RF-16, RNF-10):
 * - Las penalidades vigentes (no anuladas) se suman al total exigible del contrato.
 * - Los pagos vigentes de tipo adelanto, saldo y penalidad reducen el saldo pendiente.
 * - Los pagos anulados (anulado = true) se excluyen automáticamente.
 * - Las garantías se contabilizan en custodia separada (retenida / devuelta) y NO descuentan el alquiler.
 */
export function calcularResumenFinanciero(params: {
  montoAlquiler: number;
  fechaInicio: Date;
  pagos: PagoFinancieroInput[];
  penalidades: PenalidadFinancieraInput[];
  garantias: GarantiaFinancieraInput[];
  now?: Date;
}): ResumenFinancieroContrato {
  const alquilerCents = toCents(params.montoAlquiler);

  const penalidadesCents = params.penalidades
    .filter((p) => p.estado !== 'ANULADA')
    .reduce((acc, p) => acc + toCents(p.monto), 0);

  const totalExigibleCents = alquilerCents + penalidadesCents;

  const pagosAplicables = params.pagos.filter(
    (p) => !p.anulado && p.tipo !== 'garantia'
  );

  const totalPagadoCents = pagosAplicables.reduce((acc, p) => acc + toCents(p.monto), 0);

  const saldoCents = Math.max(0, totalExigibleCents - totalPagadoCents);
  const excedenteCents = Math.max(0, totalPagadoCents - totalExigibleCents);

  const garantiaRetenidaCents = params.garantias
    .filter((g) => g.estado === 'RETENIDA')
    .reduce((acc, g) => acc + toCents(g.monto), 0);

  const garantiaDevueltaCents = params.garantias
    .filter((g) => g.estado === 'DEVUELTA')
    .reduce((acc, g) => acc + toCents(g.monto), 0);

  // Último pago vigente (incluye cualquier pago vigente aplicable al saldo)
  const ultimoPagoFecha = pagosAplicables.reduce<Date | null>((latest, p) => {
    const fecha = new Date(p.fechaPago);
    if (!latest || fecha.getTime() > latest.getTime()) {
      return fecha;
    }
    return latest;
  }, null);

  const referenceDate = ultimoPagoFecha ?? new Date(params.fechaInicio);
  const diasAntiguedadDeuda =
    saldoCents > 0 ? daysSince(referenceDate, params.now ?? new Date()) : 0;

  return {
    montoAlquiler: round2(fromCents(alquilerCents)),
    totalPenalidades: round2(fromCents(penalidadesCents)),
    totalExigible: round2(fromCents(totalExigibleCents)),
    totalPagado: round2(fromCents(totalPagadoCents)),
    saldoPendiente: round2(fromCents(saldoCents)),
    excedentePagado: round2(fromCents(excedenteCents)),
    garantiaRetenida: round2(fromCents(garantiaRetenidaCents)),
    garantiaDevuelta: round2(fromCents(garantiaDevueltaCents)),
    ultimoPagoFecha,
    diasAntiguedadDeuda
  };
}
