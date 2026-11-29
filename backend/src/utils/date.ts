const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Devuelve la fecha en formato YYYY-MM-DD en zona horaria America/Lima (UTC-5).
 */
export function toLimaDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(date);
}

/**
 * Convierte YYYY-MM-DD a rango [inicioDia, finDia] en UTC ajustado a Lima (UTC-5).
 */
export function limaDayRange(dateStr: string): { start: Date; end: Date } {
  const start = new Date(`${dateStr}T00:00:00.000-05:00`);
  const end = new Date(`${dateStr}T23:59:59.999-05:00`);
  return { start, end };
}

/**
 * Calcula días completos entre fechaInicio y fechaFin (mínimo 1 día si coinciden).
 */
export function calculateRentalDays(fechaInicio: Date, fechaFin: Date): number {
  const startUtc = Date.UTC(
    fechaInicio.getUTCFullYear(),
    fechaInicio.getUTCMonth(),
    fechaInicio.getUTCDate()
  );
  const endUtc = Date.UTC(
    fechaFin.getUTCFullYear(),
    fechaFin.getUTCMonth(),
    fechaFin.getUTCDate()
  );
  const diff = Math.round((endUtc - startUtc) / MS_PER_DAY);
  if (diff < 0) {
    return diff;
  }
  return diff === 0 ? 1 : diff;
}

/**
 * Calcula días transcurridos desde una fecha de referencia hasta `now`.
 */
export function daysSince(referenceDate: Date, now: Date = new Date()): number {
  const diffMs = now.getTime() - referenceDate.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / MS_PER_DAY);
}

/**
 * Formatea fecha/hora en español peruano (dd/MM/yyyy HH:mm).
 */
export function formatDateTimePE(date: Date): string {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

export function formatDatePE(date: Date): string {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}
