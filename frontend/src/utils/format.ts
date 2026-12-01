const solesFormatter = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export const TIPO_PAGO_LABELS: Record<string, string> = {
  adelanto: 'Adelanto',
  saldo: 'Saldo',
  garantia: 'Garantía',
  penalidad: 'Penalidad'
};

export function formatSoles(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}S/\u00A0${solesFormatter.format(Math.abs(num))}`;
}

export function formatDatePE(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(d);
}

export function formatDateTimePE(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
}

export function todayInputDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(new Date());
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}\u00A0B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}\u00A0KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}\u00A0MB`;
}

const DETALLE_LABELS: Record<string, string> = {
  username: 'Usuario',
  rol: 'Rol',
  contrato: 'Contrato',
  monto: 'Monto',
  metodo: 'Método',
  tipo: 'Tipo',
  estado: 'Estado',
  motivo: 'Motivo',
  motivoAnulacion: 'Motivo',
  nroOperacion: 'N.° operación',
  saldoPendienteResultante: 'Saldo resultante',
  fecha: 'Fecha',
  totalEsperado: 'Esperado',
  totalContadoEfectivo: 'Contado efectivo',
  totalDiferencia: 'Diferencia',
  nombresCompletos: 'Cliente',
  nroDocumento: 'Documento',
  placa: 'Placa',
  tarifaDiaria: 'Tarifa',
  dias: 'Días',
  montoAlquiler: 'Alquiler',
  concepto: 'Concepto',
  mensaje: 'Detalle',
  archivoRestaurado: 'Archivo',
  formato: 'Formato'
};

export function formatDetalleBitacora(detalle: unknown, fallbackText: string): string {
  if (!detalle || typeof detalle !== 'object' || Array.isArray(detalle)) {
    return fallbackText || '—';
  }
  const entries = Object.entries(detalle as Record<string, unknown>)
    .filter(([, val]) => val !== null && val !== undefined && val !== '')
    .slice(0, 6)
    .map(([key, val]) => {
      const label = DETALLE_LABELS[key] || key;
      if (typeof val === 'boolean') return `${label}: ${val ? 'Sí' : 'No'}`;
      if (typeof val === 'object') return `${label}: ${JSON.stringify(val)}`;
      return `${label}: ${String(val)}`;
    });
  return entries.length > 0 ? entries.join(' | ') : fallbackText || '—';
}
