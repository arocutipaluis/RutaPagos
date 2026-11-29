import { describe, expect, it } from 'vitest';
import { calcularResumenFinanciero, calcularTotalAlquiler } from '../../src/domain/saldoCalculator.js';

describe('SaldoCalculator — Reglas financieras de contratos (RF-02, RF-07, RF-08, RF-10, RF-16)', () => {
  it('RF-07: calcula correctamente 3 días × S/ 120 = S/ 360', () => {
    expect(calcularTotalAlquiler(3, 120)).toBe(360);
    expect(calcularTotalAlquiler(7, 115.5)).toBe(808.5);
  });

  it('Corner cases RF-07: rechaza días <= 0 o tarifa <= 0', () => {
    expect(() => calcularTotalAlquiler(0, 120)).toThrow();
    expect(() => calcularTotalAlquiler(-2, 120)).toThrow();
    expect(() => calcularTotalAlquiler(3, 0)).toThrow();
    expect(() => calcularTotalAlquiler(3, -50)).toThrow();
  });

  it('RF-02 (UAT): contrato de S/ 500 con pago de S/ 200 y nuevo pago de S/ 100 reduce saldo de S/ 300 a S/ 200', () => {
    const fechaInicio = new Date('2026-11-20T09:00:00-05:00');
    const pago1 = { tipo: 'adelanto', monto: 200, anulado: false, fechaPago: new Date('2026-11-20T10:00:00-05:00') };

    const resumen1 = calcularResumenFinanciero({
      montoAlquiler: 500,
      fechaInicio,
      pagos: [pago1],
      penalidades: [],
      garantias: [],
      now: new Date('2026-11-25T10:00:00-05:00')
    });
    expect(resumen1.saldoPendiente).toBe(300);
    expect(resumen1.totalPagado).toBe(200);
    expect(resumen1.diasAntiguedadDeuda).toBe(5);

    const pago2 = { tipo: 'saldo', monto: 100, anulado: false, fechaPago: new Date('2026-11-24T10:00:00-05:00') };
    const resumen2 = calcularResumenFinanciero({
      montoAlquiler: 500,
      fechaInicio,
      pagos: [pago1, pago2],
      penalidades: [],
      garantias: [],
      now: new Date('2026-11-25T10:00:00-05:00')
    });
    expect(resumen2.totalPagado).toBe(300);
    expect(resumen2.saldoPendiente).toBe(200);
    expect(resumen2.diasAntiguedadDeuda).toBe(1);
  });

  it('RF-10 / RNF-03: excluir pagos anulados recalcula el saldo automáticamente', () => {
    const fechaInicio = new Date('2026-11-20T09:00:00-05:00');
    const resumen = calcularResumenFinanciero({
      montoAlquiler: 500,
      fechaInicio,
      pagos: [
        { tipo: 'adelanto', monto: 200, anulado: false, fechaPago: fechaInicio },
        { tipo: 'saldo', monto: 100, anulado: true, fechaPago: fechaInicio }
      ],
      penalidades: [],
      garantias: []
    });
    expect(resumen.totalPagado).toBe(200);
    expect(resumen.saldoPendiente).toBe(300);
  });

  it('RF-08: garantías retenidas/devueltas NO descuentan el alquiler pendiente; penalidades SÍ suman al exigible', () => {
    const fechaInicio = new Date('2026-11-20T09:00:00-05:00');
    const resumen = calcularResumenFinanciero({
      montoAlquiler: 360,
      fechaInicio,
      pagos: [
        { tipo: 'adelanto', monto: 160, anulado: false, fechaPago: fechaInicio },
        { tipo: 'garantia', monto: 200, anulado: false, fechaPago: fechaInicio }
      ],
      penalidades: [
        { monto: 50, estado: 'PENDIENTE' },
        { monto: 30, estado: 'ANULADA' }
      ],
      garantias: [
        { monto: 200, estado: 'RETENIDA' },
        { monto: 150, estado: 'DEVUELTA' }
      ]
    });

    expect(resumen.totalPenalidades).toBe(50);
    expect(resumen.totalExigible).toBe(410);
    expect(resumen.totalPagado).toBe(160);
    expect(resumen.saldoPendiente).toBe(250);
    expect(resumen.garantiaRetenida).toBe(200);
    expect(resumen.garantiaDevuelta).toBe(150);
  });

  it('Precisión decimal en centavos y saldo saldado devuelve 0 días de antigüedad', () => {
    const fechaInicio = new Date('2026-11-01T09:00:00-05:00');
    const resumen = calcularResumenFinanciero({
      montoAlquiler: 0.3,
      fechaInicio,
      pagos: [
        { tipo: 'adelanto', monto: 0.1, anulado: false, fechaPago: fechaInicio },
        { tipo: 'saldo', monto: 0.2, anulado: false, fechaPago: fechaInicio }
      ],
      penalidades: [],
      garantias: [],
      now: new Date('2026-11-29T09:00:00-05:00')
    });

    expect(resumen.totalPagado).toBe(0.3);
    expect(resumen.saldoPendiente).toBe(0);
    expect(resumen.diasAntiguedadDeuda).toBe(0);
  });
});
