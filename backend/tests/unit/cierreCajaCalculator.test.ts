import { describe, expect, it } from 'vitest';
import { calcularCierreCaja } from '../../src/domain/cierreCajaCalculator.js';

const METODOS = [
  { id: 1, codigo: 'efectivo', nombre: 'Efectivo' },
  { id: 2, codigo: 'transferencia', nombre: 'Transferencia' },
  { id: 3, codigo: 'billetera_digital', nombre: 'Yape / Plin' },
  { id: 4, codigo: 'tarjeta', nombre: 'Tarjeta' }
];

describe('CierreCajaCalculator — Consolidación diaria (RF-04)', () => {
  it('cuadra en 0 cuando el efectivo contado coincide con lo esperado y excluye anulados', () => {
    const result = calcularCierreCaja({
      metodos: METODOS,
      pagos: [
        { metodoPagoId: 1, monto: 150, anulado: false },
        { metodoPagoId: 1, monto: 50, anulado: false },
        { metodoPagoId: 1, monto: 999, anulado: true }, // excluido
        { metodoPagoId: 3, monto: 100, anulado: false },
        { metodoPagoId: 4, monto: 200, anulado: false }
      ],
      efectivoContado: 200
    });

    expect(result.totalEsperado).toBe(500);
    expect(result.totalContadoEfectivo).toBe(200);
    expect(result.totalDiferencia).toBe(0);
    expect(result.alertaDiferencia).toBe(false);
  });

  it('marca alertaDiferencia=true y diferencia negativa cuando falta efectivo físico', () => {
    const result = calcularCierreCaja({
      metodos: METODOS,
      pagos: [
        { metodoPagoId: 1, monto: 250, anulado: false },
        { metodoPagoId: 2, monto: 300, anulado: false }
      ],
      efectivoContado: 230
    });

    const efectivoRow = result.detalles.find((d) => d.codigo === 'efectivo')!;
    expect(efectivoRow.esperado).toBe(250);
    expect(efectivoRow.contado).toBe(230);
    expect(efectivoRow.diferencia).toBe(-20);
    expect(efectivoRow.tieneDiferencia).toBe(true);
    expect(result.totalDiferencia).toBe(-20);
    expect(result.alertaDiferencia).toBe(true);
  });

  it('marca alertaDiferencia=true y diferencia positiva cuando sobra efectivo físico', () => {
    const result = calcularCierreCaja({
      metodos: METODOS,
      pagos: [{ metodoPagoId: 1, monto: 100, anulado: false }],
      efectivoContado: 115.5
    });

    expect(result.totalDiferencia).toBe(15.5);
    expect(result.alertaDiferencia).toBe(true);
  });
});
