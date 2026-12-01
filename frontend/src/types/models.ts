export type RolUsuario = 'ADMINISTRADOR' | 'OPERADOR';

export interface Usuario {
  id: number;
  username: string;
  nombreCompleto: string;
  rol: RolUsuario;
  activo: boolean;
  intentosFallidos?: number;
  bloqueado?: boolean;
  bloqueadoHasta?: string | null;
  createdAt?: string;
}

export interface Cliente {
  id: number;
  tipoDocumento: 'DNI' | 'RUC';
  nroDocumento: string;
  nombresCompletos: string;
  telefono: string;
  licenciaConducir: string;
  correo: string | null;
  consentimientoDatos: boolean;
  fechaConsentimiento: string | null;
  _count?: { contratos: number };
}

export interface Vehiculo {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  anio: number;
  color: string | null;
  tarifaDiaria: number;
  estado: 'DISPONIBLE' | 'ALQUILADO' | 'MANTENIMIENTO';
}

export interface MetodoPago {
  id: number;
  codigo: string;
  nombre: string;
  requiereNroOperacion: boolean;
  activo: boolean;
  orden: number;
}

export interface ResumenFinanciero {
  montoAlquiler: number;
  totalPenalidades: number;
  totalExigible: number;
  totalPagado: number;
  saldoPendiente: number;
  excedentePagado: number;
  garantiaRetenida: number;
  garantiaDevuelta: number;
  ultimoPagoFecha: string | null;
  diasAntiguedadDeuda: number;
}

export interface Pago {
  id: number;
  codigoConstancia: string;
  contratoId: number;
  metodoPagoId: number;
  usuarioId: number;
  tipo: 'adelanto' | 'saldo' | 'garantia' | 'penalidad';
  monto: number;
  fechaPago: string;
  nroOperacion: string | null;
  observacion: string | null;
  anulado: boolean;
  motivoAnulacion: string | null;
  fechaAnulacion: string | null;
  metodoPago: MetodoPago;
  usuario: { id: number; username: string; nombreCompleto: string };
  usuarioAnulacion?: { id: number; username: string; nombreCompleto: string } | null;
  contrato?: {
    id: number;
    codigo: string;
    cliente: { id: number; nombresCompletos: string; tipoDocumento: string; nroDocumento: string };
    vehiculo: { id: number; placa: string; marca: string; modelo: string };
  };
}

export interface Garantia {
  id: number;
  contratoId: number;
  monto: number;
  estado: 'RETENIDA' | 'DEVUELTA' | 'ANULADA';
  fechaRetencion: string;
  fechaDevolucion: string | null;
  observacionDevolucion: string | null;
  usuarioRetencion: { id: number; username: string; nombreCompleto: string };
  usuarioDevolucion: { id: number; username: string; nombreCompleto: string } | null;
}

export interface Penalidad {
  id: number;
  contratoId: number;
  concepto: string;
  monto: number;
  fechaRegistro: string;
  estado: 'PENDIENTE' | 'PAGADA' | 'ANULADA';
  observacion: string | null;
  usuario: { id: number; username: string; nombreCompleto: string };
}

export interface Contrato {
  id: number;
  codigo: string;
  clienteId: number;
  vehiculoId: number;
  fechaInicio: string;
  fechaFin: string;
  dias: number;
  tarifaDiaria: number;
  montoAlquiler: number;
  estado: 'VIGENTE' | 'FINALIZADO' | 'CANCELADO';
  observaciones: string | null;
  cliente: Cliente;
  vehiculo: Vehiculo;
  usuario: { id: number; username: string; nombreCompleto: string };
  pagos: Pago[];
  garantias: Garantia[];
  penalidades: Penalidad[];
  resumenFinanciero: ResumenFinanciero;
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

export interface ResumenCierreDia {
  fecha: string;
  detalles: LineaCierreCaja[];
  totalEsperado: number;
  totalContadoEfectivo: number;
  totalContadoGeneral: number;
  totalDiferencia: number;
  alertaDiferencia: boolean;
  cantidadPagosVigentes: number;
  cantidadPagosAnulados: number;
  cierresPreviosDelDia?: number;
  yaExisteCierreFecha?: boolean;
  pagosDelDia: Pago[];
}

export interface CierreCajaHistorial {
  id: number;
  fecha: string;
  totalEsperado: number;
  totalContadoEfectivo: number;
  totalContadoGeneral: number;
  totalDiferencia: number;
  observaciones: string | null;
  createdAt: string;
  usuario: { id: number; username: string; nombreCompleto: string };
}

export interface ReporteIngresosResponse {
  totalIngresos: number;
  totalAlquilerYPenalidades: number;
  totalGarantiasRecibidas: number;
  cantidadPagos: number;
  totalesPorMetodo: Array<{
    metodoPagoId: number;
    codigo: string;
    nombre: string;
    cantidad: number;
    total: number;
  }>;
  pagos: Array<{
    id: number;
    codigoConstancia: string;
    fechaPago: string;
    contratoCodigo: string;
    clienteNombre: string;
    vehiculoPlaca: string;
    tipo: string;
    metodoNombre: string;
    nroOperacion: string | null;
    monto: number;
    usuarioNombre: string;
  }>;
}

export interface SaldoPendienteItem {
  contratoId: number;
  contratoCodigo: string;
  estadoContrato: string;
  clienteId: number;
  clienteNombre: string;
  clienteDocumento: string;
  clienteTelefono: string;
  vehiculo: string;
  totalExigible: number;
  totalPagado: number;
  saldoPendiente: number;
  garantiaRetenida: number;
  ultimoPagoFecha: string | null;
  diasAntiguedadDeuda: number;
}

export interface BitacoraItem {
  id: number;
  accion: string;
  entidad: string;
  entidadId: string | null;
  detalle: unknown;
  detalleTexto: string;
  ip: string | null;
  fechaHora: string;
  usuario: { id: number; username: string; nombreCompleto: string; rol: string } | null;
}

export interface RespaldoItem {
  id: number;
  nombreArchivo: string;
  tipo: string;
  tamanoBytes: number;
  sha256: string;
  resumenRegistros: {
    usuarios: number;
    clientes: number;
    vehiculos: number;
    contratos: number;
    pagos: number;
    pagosVigentes: number;
    totalPagosVigentes: number;
    cierresCaja: number;
  } | null;
  usuario: { id: number; username: string; nombreCompleto: string } | null;
  fechaCreacion: string;
  ultimaVerificacion: string | null;
  existeEnDisco: boolean;
}
