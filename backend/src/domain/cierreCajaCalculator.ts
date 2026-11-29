import { fromCents, round2, toCents } from '../utils/money.js';

export interface MetodoPagoItem {
  id: number;
  codigo: string;
  nombre: string;
}

export interface PagoCierreInput {
  metodoPagoId: number;
  monto: number;
  anulado: boolean;
}

export interface LineaCierreCaja {
  metodoPagoId: number;
  codigo: string;
  nombre: string;
  cantidadPagos: number;
  esperado: number;
  contado: number;
  diferencia: number;
  tieneDiferencia: boolean;
}

export interface ResultadoCierreCaja {
  detalles: LineaCierreCaja[];
  totalEsperado: number;
  totalContadoEfectivo: number;
  totalContadoGeneral: number;
  totalDiferencia: number;
  alertaDiferencia: boolean;
}

/**
 * Motor puro de consolidación de cierre de caja diario (RF-04).
 * Compara lo esperado (pagos vigentes del día) contra lo contado (efectivo físico y opcionalmente otros métodos).
 */
export function calcularCierreCaja(params: {
  metodos: MetodoPagoItem[];
  pagos: PagoCierreInput[];
  efectivoContado: number;
  contadosPorMetodo?: Record<number, number>;
}): ResultadoCierreCaja {
  const pagosVigentes = params.pagos.filter((p) => !p.anulado);

  let totalEsperadoCents = 0;
  let totalContadoCents = 0;
  let totalContadoEfectivoCents = toCents(params.efectivoContado);
  let alertaDiferencia = false;

  const detalles: LineaCierreCaja[] = params.metodos.map((metodo) => {
    const delMetodo = pagosVigentes.filter((p) => p.metodoPagoId === metodo.id);
    const esperadoCents = delMetodo.reduce((acc, p) => acc + toCents(p.monto), 0);

    let contadoCents: number;
    if (metodo.codigo === 'efectivo') {
      contadoCents = totalContadoEfectivoCents;
    } else if (
      params.contadosPorMetodo &&
      typeof params.contadosPorMetodo[metodo.id] === 'number' &&
      Number.isFinite(params.contadosPorMetodo[metodo.id])
    ) {
      contadoCents = toCents(params.contadosPorMetodo[metodo.id]);
    } else {
      contadoCents = esperadoCents;
    }

    const diferenciaCents = contadoCents - esperadoCents;
    const tieneDiferencia = diferenciaCents !== 0;
    if (tieneDiferencia) {
      alertaDiferencia = true;
    }

    totalEsperadoCents += esperadoCents;
    totalContadoCents += contadoCents;

    return {
      metodoPagoId: metodo.id,
      codigo: metodo.codigo,
      nombre: metodo.nombre,
      cantidadPagos: delMetodo.length,
      esperado: round2(fromCents(esperadoCents)),
      contado: round2(fromCents(contadoCents)),
      diferencia: round2(fromCents(diferenciaCents)),
      tieneDiferencia
    };
  });

  const totalDiferenciaCents = totalContadoCents - totalEsperadoCents;
  if (totalDiferenciaCents !== 0) {
    alertaDiferencia = true;
  }

  return {
    detalles,
    totalEsperado: round2(fromCents(totalEsperadoCents)),
    totalContadoEfectivo: round2(fromCents(totalContadoEfectivoCents)),
    totalContadoGeneral: round2(fromCents(totalContadoCents)),
    totalDiferencia: round2(fromCents(totalDiferenciaCents)),
    alertaDiferencia
  };
}
