import { apiRequest, downloadBinaryFile } from './client';
import type {
  BitacoraItem,
  CierreCajaHistorial,
  Cliente,
  Contrato,
  Garantia,
  MetodoPago,
  Pago,
  Penalidad,
  ReporteIngresosResponse,
  RespaldoItem,
  ResumenCierreDia,
  ResumenFinanciero,
  SaldoPendienteItem,
  Usuario,
  Vehiculo
} from '../types/models';

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== null) {
      qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const api = {
  auth: {
    me: () => apiRequest<{ user: Usuario }>('/api/auth/me'),
    login: (username: string, password: string) =>
      apiRequest<{ user: Usuario; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      }),
    logout: () => apiRequest<{ message: string }>('/api/auth/logout', { method: 'POST' })
  },

  usuarios: {
    listar: () => apiRequest<{ data: Usuario[] }>('/api/usuarios'),
    crear: (payload: {
      username: string;
      nombreCompleto: string;
      password: string;
      rol: 'ADMINISTRADOR' | 'OPERADOR';
    }) =>
      apiRequest<{ data: Usuario }>('/api/usuarios', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    actualizar: (
      id: number,
      payload: {
        nombreCompleto?: string;
        rol?: 'ADMINISTRADOR' | 'OPERADOR';
        activo?: boolean;
        password?: string;
        desbloquear?: boolean;
      }
    ) =>
      apiRequest<{ data: Usuario }>(`/api/usuarios/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      })
  },

  clientes: {
    listar: (search?: string) => apiRequest<{ data: Cliente[] }>(`/api/clientes${buildQuery({ search })}`),
    verificarDocumento: (nroDocumento: string) =>
      apiRequest<{ data: { existe: boolean; clientes: Cliente[] } }>(
        `/api/clientes/verificar-documento${buildQuery({ nroDocumento })}`
      ),
    crear: (payload: {
      tipoDocumento: 'DNI' | 'RUC';
      nroDocumento: string;
      nombresCompletos: string;
      telefono: string;
      licenciaConducir: string;
      correo?: string;
      consentimientoDatos: boolean;
      confirmarDuplicado?: boolean;
    }) =>
      apiRequest<{ data: Cliente }>('/api/clientes', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    actualizar: (id: number, payload: Partial<Cliente>) =>
      apiRequest<{ data: Cliente }>(`/api/clientes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      })
  },

  vehiculos: {
    listar: (params?: { estado?: string; search?: string }) =>
      apiRequest<{ data: Vehiculo[] }>(`/api/vehiculos${buildQuery(params || {})}`),
    crear: (payload: Omit<Vehiculo, 'id'>) =>
      apiRequest<{ data: Vehiculo }>('/api/vehiculos', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    actualizar: (id: number, payload: Partial<Omit<Vehiculo, 'id'>>) =>
      apiRequest<{ data: Vehiculo }>(`/api/vehiculos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      })
  },

  contratos: {
    listar: (params?: { estado?: string; clienteId?: number; search?: string }) =>
      apiRequest<{ data: Contrato[] }>(`/api/contratos${buildQuery(params || {})}`),
    obtener: (id: number) => apiRequest<{ data: Contrato }>(`/api/contratos/${id}`),
    crear: (payload: {
      clienteId: number;
      vehiculoId: number;
      fechaInicio: string;
      fechaFin: string;
      tarifaDiaria?: number;
      observaciones?: string;
    }) =>
      apiRequest<{ data: Contrato }>('/api/contratos', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    cambiarEstado: (id: number, estado: 'VIGENTE' | 'FINALIZADO' | 'CANCELADO') =>
      apiRequest<{ data: Contrato }>(`/api/contratos/${id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado })
      })
  },

  pagos: {
    listarMetodos: (activos = true) =>
      apiRequest<{ data: MetodoPago[] }>(`/api/pagos/metodos${buildQuery({ activos })}`),
    crearMetodo: (payload: { codigo: string; nombre: string; requiereNroOperacion: boolean }) =>
      apiRequest<{ data: MetodoPago }>('/api/pagos/metodos', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    listar: (params?: { contratoId?: number; desde?: string; hasta?: string; soloVigentes?: boolean }) =>
      apiRequest<{ data: Pago[] }>(`/api/pagos${buildQuery(params || {})}`),
    verificarOperacion: (nro: string) =>
      apiRequest<{
        data: {
          repetido: boolean;
          coincidencias: Array<{
            id: number;
            codigoConstancia: string;
            contratoCodigo: string;
            cliente: string;
            metodo: string;
            monto: number;
            fechaPago: string;
            anulado: boolean;
          }>;
        };
      }>(`/api/pagos/verificar-operacion${buildQuery({ nro })}`),
    registrar: (payload: {
      contratoId: number;
      metodoPagoId: number;
      tipo: 'adelanto' | 'saldo' | 'garantia' | 'penalidad';
      monto: number;
      fechaPago?: string;
      nroOperacion?: string;
      observacion?: string;
      confirmarOperacionRepetida?: boolean;
    }) =>
      apiRequest<{
        data: { pago: Pago; contratoCodigo: string; resumenFinanciero: ResumenFinanciero };
      }>('/api/pagos', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    anular: (id: number, motivo: string) =>
      apiRequest<{ data: { pago: Pago; resumenFinanciero: ResumenFinanciero } }>(`/api/pagos/${id}/anular`, {
        method: 'PATCH',
        body: JSON.stringify({ motivo })
      }),
    descargarConstancia: (pagoId: number, codigoConstancia: string) =>
      downloadBinaryFile(`/api/pagos/${pagoId}/constancia`, `Constancia_${codigoConstancia}.pdf`),
    devolverGarantia: (garantiaId: number, observacionDevolucion?: string) =>
      apiRequest<{ data: Garantia }>(`/api/pagos/garantias/${garantiaId}/devolver`, {
        method: 'PATCH',
        body: JSON.stringify({ observacionDevolucion })
      }),
    registrarPenalidad: (
      contratoId: number,
      payload: { concepto: string; monto: number; observacion?: string }
    ) =>
      apiRequest<{ data: { penalidad: Penalidad; resumenFinanciero: ResumenFinanciero } }>(
        `/api/pagos/contratos/${contratoId}/penalidades`,
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      ),
    anularPenalidad: (penalidadId: number) =>
      apiRequest<{ data: Penalidad }>(`/api/pagos/penalidades/${penalidadId}/anular`, {
        method: 'PATCH'
      })
  },

  cierreCaja: {
    resumen: (fecha?: string) =>
      apiRequest<{ data: ResumenCierreDia }>(`/api/cierre-caja/resumen${buildQuery({ fecha })}`),
    historial: () => apiRequest<{ data: CierreCajaHistorial[] }>('/api/cierre-caja/historial'),
    registrar: (payload: {
      fecha?: string;
      efectivoContado: number;
      contadosPorMetodo?: Record<string, number>;
      observaciones?: string;
    }) =>
      apiRequest<{ data: { cierre: CierreCajaHistorial; alertaDiferencia: boolean } }>('/api/cierre-caja', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
  },

  reportes: {
    resumenOperativo: () =>
      apiRequest<{
        data: {
          fecha: string;
          contratosVigentes: number;
          vehiculosDisponibles: number;
          pagosRegistradosHoy: number;
          ingresosHoy: number;
          contratosConSaldoPendiente: number;
          totalPorCobrar: number;
        };
      }>('/api/reportes/resumen-operativo'),
    ingresos: (params?: { desde?: string; hasta?: string; metodoPagoId?: number; clienteId?: number }) =>
      apiRequest<{ data: ReporteIngresosResponse }>(`/api/reportes/ingresos${buildQuery(params || {})}`),
    saldosPendientes: (params?: { clienteId?: number; search?: string }) =>
      apiRequest<{
        data: { cantidadContratosConSaldo: number; totalPorCobrar: number; items: SaldoPendienteItem[] };
      }>(`/api/reportes/saldos-pendientes${buildQuery(params || {})}`),
    exportarExcel: (params?: { desde?: string; hasta?: string; metodoPagoId?: number; clienteId?: number }) =>
      downloadBinaryFile(`/api/reportes/export/excel${buildQuery(params || {})}`, 'RutaPagos_Reporte.xlsx'),
    exportarPdf: (params?: { desde?: string; hasta?: string; metodoPagoId?: number; clienteId?: number }) =>
      downloadBinaryFile(`/api/reportes/export/pdf${buildQuery(params || {})}`, 'RutaPagos_Reporte.pdf')
  },

  bitacora: {
    listar: (params?: { desde?: string; hasta?: string; entidad?: string; accion?: string }) =>
      apiRequest<{ data: BitacoraItem[] }>(`/api/bitacora${buildQuery(params || {})}`)
  },

  respaldos: {
    listar: () =>
      apiRequest<{
        data: {
          politica: { programacionCron: string; retencionDias: number; programadorActivo: boolean };
          metricasActuales: NonNullable<RespaldoItem['resumenRegistros']>;
          respaldos: RespaldoItem[];
        };
      }>('/api/respaldos'),
    generar: () => apiRequest<{ data: { respaldo: RespaldoItem } }>('/api/respaldos/generar', { method: 'POST' }),
    verificar: (nombreArchivo: string) =>
      apiRequest<{ data: { nombreArchivo: string; integridad: string; sha256: string } }>(
        '/api/respaldos/verificar',
        { method: 'POST', body: JSON.stringify({ nombreArchivo }) }
      ),
    restaurar: (nombreArchivo: string) =>
      apiRequest<{
        data: {
          archivoRestaurado: string;
          integridad: string;
          metricasRestauradas: NonNullable<RespaldoItem['resumenRegistros']>;
        };
      }>('/api/respaldos/restaurar', { method: 'POST', body: JSON.stringify({ nombreArchivo }) }),
    descargar: (nombreArchivo: string) =>
      downloadBinaryFile(`/api/respaldos/${encodeURIComponent(nombreArchivo)}/descargar`, nombreArchivo)
  }
};
