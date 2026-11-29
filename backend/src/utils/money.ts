/**
 * Convierte un monto en soles a centavos enteros para evitar errores de coma flotante.
 */
export function toCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

/**
 * Convierte centavos enteros a soles redondeados a 2 decimales.
 */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Redondea cualquier valor numérico a 2 decimales exactos.
 */
export function round2(amount: number): number {
  return fromCents(toCents(amount));
}

/**
 * Formatea un monto en soles peruanos (ej. "S/ 360.00").
 */
export function formatSoles(amount: number): string {
  const rounded = round2(amount);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded).toFixed(2);
  return `${sign}S/ ${abs}`;
}
