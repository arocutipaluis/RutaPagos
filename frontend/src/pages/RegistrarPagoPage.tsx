import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileDown,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  X
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import type { Contrato, MetodoPago, Pago, ResumenFinanciero } from '../types/models';
import { formatDateTimePE, formatSoles, TIPO_PAGO_LABELS, todayInputDate } from '../utils/format';

interface OperacionCoincidencia {
  id: number;
  codigoConstancia: string;
  contratoCodigo: string;
  cliente: string;
  metodo: string;
  monto: number;
  fechaPago: string;
  anulado: boolean;
}

export function RegistrarPagoPage() {
  const { isAdmin } = useAuth();

  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [pagosRecientes, setPagosRecientes] = useState<Pago[]>([]);
  const [stats, setStats] = useState<{
    contratosVigentes: number;
    vehiculosDisponibles: number;
    ingresosHoy: number;
    totalPorCobrar: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Formulario P2 (RF-01, RF-02, RF-03, RF-14, RNF-07 <= 4 clics)
  const [contratoId, setContratoId] = useState<string>('');
  const [tipo, setTipo] = useState<'adelanto' | 'saldo' | 'garantia' | 'penalidad'>('adelanto');
  const [metodoPagoId, setMetodoPagoId] = useState<string>('');
  const [monto, setMonto] = useState<string>('');
  const [nroOperacion, setNroOperacion] = useState<string>('');
  const [fechaPago, setFechaPago] = useState<string>(todayInputDate());
  const [observacion, setObservacion] = useState<string>('');
  const [confirmarOperacionRepetida, setConfirmarOperacionRepetida] = useState(false);

  const [duplicadoOperacion, setDuplicadoOperacion] = useState<OperacionCoincidencia[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [ultimoPagoRegistrado, setUltimoPagoRegistrado] = useState<{
    pago: Pago;
    contratoCodigo: string;
    resumenFinanciero: ResumenFinanciero;
  } | null>(null);

  // Modal anulacion logica (solo Administrador - RF-10)
  const [pagoAAnular, setPagoAAnular] = useState<Pago | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);
  const [anulacionError, setAnulacionError] = useState<string | null>(null);

  // Modal nuevo método de pago configurable (solo Administrador - AUD-08 / Riesgo #7)
  const [showMetodoModal, setShowMetodoModal] = useState(false);
  const [nuevoMetodoNombre, setNuevoMetodoNombre] = useState('');
  const [nuevoMetodoReqOp, setNuevoMetodoReqOp] = useState(true);
  const [creandoMetodo, setCreandoMetodo] = useState(false);
  const [metodoError, setMetodoError] = useState<string | null>(null);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [cRes, mRes, pRes, sRes] = await Promise.all([
        api.contratos.listar(),
        api.pagos.listarMetodos(true),
        api.pagos.listar(),
        api.reportes.resumenOperativo()
      ]);

      const activos = cRes.data.filter((c) => c.estado !== 'CANCELADO');
      setContratos(activos);
      setMetodos(mRes.data);
      setPagosRecientes(pRes.data.slice(0, 20));
      setStats(sRes.data);

      setContratoId((prev) => {
        if (prev && activos.some((c) => String(c.id) === prev)) return prev;
        const firstVigente = activos.find((c) => c.estado === 'VIGENTE') || activos[0];
        return firstVigente ? String(firstVigente.id) : '';
      });

      setMetodoPagoId((prev) => {
        if (prev && mRes.data.some((m) => String(m.id) === prev)) return prev;
        return mRes.data[0] ? String(mRes.data[0].id) : '';
      });
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'No se pudieron cargar los datos operativos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const contratoSeleccionado = useMemo(
    () => contratos.find((c) => String(c.id) === contratoId) || null,
    [contratos, contratoId]
  );

  const metodoSeleccionado = useMemo(
    () => metodos.find((m) => String(m.id) === metodoPagoId) || null,
    [metodos, metodoPagoId]
  );

  // Verificación en tiempo real de N.° de operación repetido (RF-14)
  useEffect(() => {
    const trimmed = nroOperacion.trim();
    if (!metodoSeleccionado?.requiereNroOperacion || trimmed.length < 3) {
      setDuplicadoOperacion([]);
      setConfirmarOperacionRepetida(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.pagos.verificarOperacion(trimmed);
        setDuplicadoOperacion(res.data.repetido ? res.data.coincidencias : []);
      } catch {
        setDuplicadoOperacion([]);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [nroOperacion, metodoSeleccionado]);

  // Proyección en vivo del saldo pendiente al escribir el monto (RF-02)
  const montoNumerico = Number(monto);
  const saldoProyectado = useMemo(() => {
    if (!contratoSeleccionado) return null;
    const base = contratoSeleccionado.resumenFinanciero.saldoPendiente;
    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) return base;
    if (tipo === 'garantia') return base;
    return Math.max(0, Math.round((base - montoNumerico) * 100) / 100);
  }, [contratoSeleccionado, montoNumerico, tipo]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!contratoId) {
      setFormError('Selecciona un contrato antes de registrar el pago.');
      return;
    }
    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      setFormError('Ingresa un monto mayor a S/ 0.00.');
      return;
    }
    if (metodoSeleccionado?.requiereNroOperacion && !nroOperacion.trim()) {
      setFormError(`El método ${metodoSeleccionado.nombre} requiere el N.° de operación.`);
      return;
    }
    if (duplicadoOperacion.length > 0 && !confirmarOperacionRepetida) {
      setFormError(
        'El N.° de operación ya fue registrado anteriormente. Corrígelo o marca la casilla de confirmación explícita.'
      );
      return;
    }

    setSubmitting(true);
    try {
      // AUD-07: si la fecha elegida es hoy, omitir fechaPago para registrar la hora real exacta en servidor
      const esHoy = fechaPago === todayInputDate();
      const res = await api.pagos.registrar({
        contratoId: Number(contratoId),
        metodoPagoId: Number(metodoPagoId),
        tipo,
        monto: montoNumerico,
        fechaPago: fechaPago && !esHoy ? `${fechaPago}T12:00:00-05:00` : undefined,
        nroOperacion: metodoSeleccionado?.requiereNroOperacion ? nroOperacion.trim() : undefined,
        observacion: observacion.trim() || undefined,
        confirmarOperacionRepetida
      });

      setUltimoPagoRegistrado(res.data);
      setMonto('');
      setNroOperacion('');
      setObservacion('');
      setDuplicadoOperacion([]);
      setConfirmarOperacionRepetida(false);
      await cargarDatos();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.code === 'DUPLICATE_OPERATION_NUMBER') {
          const det = err.details as { coincidencias?: OperacionCoincidencia[] } | undefined;
          if (det?.coincidencias) setDuplicadoOperacion(det.coincidencias);
        }
      } else {
        setFormError('No se pudo registrar el pago.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarAnulacion = async (e: FormEvent) => {
    e.preventDefault();
    if (!pagoAAnular) return;
    setAnulacionError(null);
    if (motivoAnulacion.trim().length < 5) {
      setAnulacionError('Indica un motivo de al menos 5 caracteres.');
      return;
    }
    setAnulando(true);
    try {
      await api.pagos.anular(pagoAAnular.id, motivoAnulacion.trim());
      setPagoAAnular(null);
      setMotivoAnulacion('');
      await cargarDatos();
    } catch (err) {
      setAnulacionError(err instanceof ApiError ? err.message : 'No se pudo anular el pago.');
    } finally {
      setAnulando(false);
    }
  };

  const handleCrearMetodo = async (e: FormEvent) => {
    e.preventDefault();
    setMetodoError(null);
    const nombre = nuevoMetodoNombre.trim();
    if (nombre.length < 2) {
      setMetodoError('Ingresa el nombre del método de pago (ej. Izipay o Bim).');
      return;
    }
    const codigo = nombre
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    setCreandoMetodo(true);
    try {
      const created = await api.pagos.crearMetodo({
        codigo,
        nombre,
        requiereNroOperacion: nuevoMetodoReqOp
      });
      setShowMetodoModal(false);
      setNuevoMetodoNombre('');
      setNuevoMetodoReqOp(true);
      await cargarDatos();
      setMetodoPagoId(String(created.data.id));
    } catch (err) {
      setMetodoError(err instanceof ApiError ? err.message : 'No se pudo agregar el método de pago.');
    } finally {
      setCreandoMetodo(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Registrar pago</h1>
          <p className="page-header__desc">
            Asocia adelantos, saldos, garantías o penalidades a un contrato, recalcula el saldo al instante y emite la constancia en PDF.
          </p>
        </div>
        <div className="page-header__actions">
          {isAdmin && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setShowMetodoModal(true);
                setMetodoError(null);
              }}
            >
              <PlusCircle size={15} aria-hidden="true" />
              <span>Nuevo método</span>
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={() => void cargarDatos()}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </header>

      {stats && (
        <section className="stat-strip" aria-label="Resumen operativo del día">
          <div className="stat-item">
            <span className="stat-item__label">Contratos vigentes</span>
            <span className="stat-item__value">{stats.contratosVigentes}</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Vehículos disponibles</span>
            <span className="stat-item__value">{stats.vehiculosDisponibles}</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Cobrado hoy</span>
            <span className="stat-item__value stat-item__value--accent">{formatSoles(stats.ingresosHoy)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Saldo total por cobrar</span>
            <span className="stat-item__value stat-item__value--error">{formatSoles(stats.totalPorCobrar)}</span>
          </div>
        </section>
      )}

      {loadError && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="skeleton-stack" aria-busy="true" aria-label="Cargando contratos y pagos">
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : (
        <>
          <div className="grid-workbench">
            {/* Formulario P2 */}
            <section className="panel" aria-labelledby="form-pago-title">
              <h2 id="form-pago-title" className="panel__title">
                Nuevo registro de pago
              </h2>

              {ultimoPagoRegistrado && (
                <div className="alert alert--success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <div style={{ flex: 1 }}>
                    <div>
                      <strong>
                        Pago {ultimoPagoRegistrado.pago.codigoConstancia} registrado en{' '}
                        {ultimoPagoRegistrado.contratoCodigo}
                      </strong>{' '}
                      por {formatSoles(ultimoPagoRegistrado.pago.monto)}. Saldo pendiente actualizado:{' '}
                      <span className="mono">
                        {formatSoles(ultimoPagoRegistrado.resumenFinanciero.saldoPendiente)}
                      </span>
                      .
                    </div>
                    <div className="btn-row" style={{ marginTop: 'var(--space-xs)' }}>
                      <button
                        type="button"
                        className="btn btn--sm btn--primary"
                        onClick={() =>
                          void api.pagos.descargarConstancia(
                            ultimoPagoRegistrado.pago.id,
                            ultimoPagoRegistrado.pago.codigoConstancia
                          )
                        }
                      >
                        <FileDown size={14} aria-hidden="true" />
                        <span>Emitir constancia PDF</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <div className="alert alert--error" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="form-grid">
                  <div className="field form-span-full">
                    <label htmlFor="pago-contrato" className="field__label">
                      Contrato <span className="field__req">*</span>
                    </label>
                    <select
                      id="pago-contrato"
                      className="select"
                      value={contratoId}
                      onChange={(e) => setContratoId(e.target.value)}
                      required
                    >
                      {contratos.length === 0 && <option value="">No hay contratos activos</option>}
                      {contratos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} - {c.cliente.nombresCompletos} - {c.vehiculo.placa} ({c.vehiculo.marca}{' '}
                          {c.vehiculo.modelo})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="pago-tipo" className="field__label">
                      Tipo de pago <span className="field__req">*</span>
                    </label>
                    <select
                      id="pago-tipo"
                      className="select"
                      value={tipo}
                      onChange={(e) =>
                        setTipo(e.target.value as 'adelanto' | 'saldo' | 'garantia' | 'penalidad')
                      }
                    >
                      <option value="adelanto">Adelanto</option>
                      <option value="saldo">Saldo</option>
                      <option value="garantia">Garantía (en custodia)</option>
                      <option value="penalidad">Penalidad / cobro adicional</option>
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="pago-metodo" className="field__label">
                      Método de pago <span className="field__req">*</span>
                    </label>
                    <select
                      id="pago-metodo"
                      className="select"
                      value={metodoPagoId}
                      onChange={(e) => setMetodoPagoId(e.target.value)}
                    >
                      {metodos.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="pago-monto" className="field__label">
                      Monto (S/) <span className="field__req">*</span>
                    </label>
                    <input
                      id="pago-monto"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      className="input input--mono"
                      placeholder="0.00"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pago-operacion" className="field__label">
                      N.° de operación
                      {metodoSeleccionado?.requiereNroOperacion && <span className="field__req">*</span>}
                    </label>
                    <input
                      id="pago-operacion"
                      type="text"
                      className="input input--mono"
                      placeholder={
                        metodoSeleccionado?.requiereNroOperacion ? 'ej. YP-991024' : 'No requerido en efectivo'
                      }
                      value={nroOperacion}
                      onChange={(e) => setNroOperacion(e.target.value)}
                      disabled={!metodoSeleccionado?.requiereNroOperacion}
                      aria-invalid={duplicadoOperacion.length > 0}
                    />
                    <span className="field__helper">
                      {metodoSeleccionado?.requiereNroOperacion
                        ? 'Se verifica automáticamente que no haya sido usado antes.'
                        : 'Solo aplica para transferencia, Yape/Plin o tarjeta.'}
                    </span>
                  </div>

                  {duplicadoOperacion.length > 0 && (
                    <div className="form-span-full">
                      <div className="alert alert--warn" role="alert">
                        <ShieldAlert size={18} aria-hidden="true" />
                        <div>
                          <strong>Alerta: el N.° de operación ya existe.</strong> Se encontró en{' '}
                          {duplicadoOperacion[0].codigoConstancia} (contrato{' '}
                          {duplicadoOperacion[0].contratoCodigo}, {duplicadoOperacion[0].cliente},{' '}
                          {formatSoles(duplicadoOperacion[0].monto)}). Verifica la captura antes de guardar.
                        </div>
                      </div>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={confirmarOperacionRepetida}
                          onChange={(e) => setConfirmarOperacionRepetida(e.target.checked)}
                        />
                        <span>
                          Confirmo que verifiqué el comprobante y deseo registrar este N.° de operación repetido.
                        </span>
                      </label>
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor="pago-fecha" className="field__label">
                      Fecha del pago
                    </label>
                    <input
                      id="pago-fecha"
                      type="date"
                      max={todayInputDate()}
                      className="input input--mono"
                      value={fechaPago}
                      onChange={(e) => setFechaPago(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="pago-obs" className="field__label">
                      Observación
                    </label>
                    <input
                      id="pago-obs"
                      type="text"
                      className="input"
                      placeholder="Nota breve opcional"
                      value={observacion}
                      onChange={(e) => setObservacion(e.target.value)}
                    />
                  </div>
                </div>

                <div className="btn-row" style={{ marginTop: 'var(--space-lg)' }}>
                  <button type="submit" className="btn btn--primary" disabled={submitting || !contratoId}>
                    <PlusCircle size={16} aria-hidden="true" />
                    <span>{submitting ? 'Registrando…' : 'Registrar pago'}</span>
                  </button>
                  {ultimoPagoRegistrado && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        void api.pagos.descargarConstancia(
                          ultimoPagoRegistrado.pago.id,
                          ultimoPagoRegistrado.pago.codigoConstancia
                        )
                      }
                    >
                      <FileDown size={16} aria-hidden="true" />
                      <span>Emitir constancia PDF</span>
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* Resumen financiero en vivo del contrato (P2) */}
            <aside className="panel" aria-labelledby="resumen-contrato-title">
              <h2 id="resumen-contrato-title" className="panel__title">
                Cálculo automático de saldo
              </h2>
              {contratoSeleccionado ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                  <div className="well">
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {contratoSeleccionado.codigo}
                    </div>
                    <div style={{ fontWeight: 500 }}>{contratoSeleccionado.cliente.nombresCompletos}</div>
                    <div className="text-muted">
                      {contratoSeleccionado.vehiculo.placa} - {contratoSeleccionado.vehiculo.marca}{' '}
                      {contratoSeleccionado.vehiculo.modelo} ({contratoSeleccionado.dias} días)
                    </div>
                  </div>

                  <div className="balance-box">
                    <div className="balance-row">
                      <span>Total del alquiler</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.montoAlquiler)}
                      </span>
                    </div>
                    <div className="balance-row">
                      <span>Penalidades cargadas</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.totalPenalidades)}
                      </span>
                    </div>
                    <div className="balance-row">
                      <span>Total exigible</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.totalExigible)}
                      </span>
                    </div>
                    <div className="balance-row">
                      <span>Pagado vigente</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.totalPagado)}
                      </span>
                    </div>
                    <div
                      className={`balance-row balance-row--total ${
                        contratoSeleccionado.resumenFinanciero.saldoPendiente > 0
                          ? 'balance-row--due'
                          : 'balance-row--paid'
                      }`}
                    >
                      <span>Saldo pendiente (automático)</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.saldoPendiente)}
                      </span>
                    </div>
                    {Number.isFinite(montoNumerico) && montoNumerico > 0 && tipo !== 'garantia' && (
                      <div className="balance-row">
                        <span>Saldo estimado tras este pago</span>
                        <span className="balance-row__value">{formatSoles(saldoProyectado ?? 0)}</span>
                      </div>
                    )}
                    <div
                      className="balance-row"
                      style={{ paddingTop: 'var(--space-xs)', borderTop: '1px solid var(--color-rule)' }}
                    >
                      <span>Garantía en custodia (retenida)</span>
                      <span className="balance-row__value">
                        {formatSoles(contratoSeleccionado.resumenFinanciero.garantiaRetenida)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state__title">Sin contrato seleccionado</div>
                  <p className="empty-state__desc">
                    Crea un contrato vigente en el módulo Contratos para comenzar a registrar pagos.
                  </p>
                </div>
              )}
            </aside>
          </div>

          {/* Historial reciente de pagos */}
          <section className="panel" aria-labelledby="pagos-recientes-title">
            <h2 id="pagos-recientes-title" className="panel__title">
              Pagos recientes
            </h2>

            {pagosRecientes.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__title">Aún no hay pagos registrados</div>
                <p className="empty-state__desc">
                  Los pagos que registres en el formulario superior aparecerán aquí con su constancia PDF.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--responsive">
                  <thead>
                    <tr>
                      <th>Constancia</th>
                      <th>Fecha</th>
                      <th>Contrato</th>
                      <th>Cliente</th>
                      <th>Tipo</th>
                      <th>Método</th>
                      <th>N.° operación</th>
                      <th className="num">Monto</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagosRecientes.map((p) => (
                      <tr key={p.id} className={p.anulado ? 'row--voided' : undefined}>
                        <td data-label="Constancia" className="mono">
                          {p.codigoConstancia}
                        </td>
                        <td data-label="Fecha">{formatDateTimePE(p.fechaPago)}</td>
                        <td data-label="Contrato" className="mono">
                          {p.contrato?.codigo || '—'}
                        </td>
                        <td data-label="Cliente">{p.contrato?.cliente.nombresCompletos || '—'}</td>
                        <td data-label="Tipo">{TIPO_PAGO_LABELS[p.tipo] || p.tipo}</td>
                        <td data-label="Método">{p.metodoPago.nombre}</td>
                        <td data-label="N.° operación" className="mono">
                          {p.nroOperacion || '—'}
                        </td>
                        <td data-label="Monto" className="num">
                          {formatSoles(p.monto)}
                        </td>
                        <td data-label="Estado" className="no-strike">
                          {p.anulado ? (
                            <span className="status status--error" title={p.motivoAnulacion || ''}>
                              <Ban size={14} aria-hidden="true" />
                              <span>Anulado</span>
                            </span>
                          ) : (
                            <span className="status status--ok">
                              <CheckCircle2 size={14} aria-hidden="true" />
                              <span>Vigente</span>
                            </span>
                          )}
                        </td>
                        <td data-label="Acciones" className="no-strike">
                          <div className="btn-row">
                            <button
                              type="button"
                              className="btn btn--sm btn--ghost"
                              onClick={() => void api.pagos.descargarConstancia(p.id, p.codigoConstancia)}
                            >
                              <FileDown size={14} aria-hidden="true" />
                              <span>PDF</span>
                            </button>
                            {isAdmin && !p.anulado && (
                              <button
                                type="button"
                                className="btn btn--sm btn--danger"
                                onClick={() => {
                                  setPagoAAnular(p);
                                  setMotivoAnulacion('');
                                  setAnulacionError(null);
                                }}
                              >
                                <Ban size={14} aria-hidden="true" />
                                <span>Anular</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal de anulación lógica (solo Administrador - RF-10, RNF-03) */}
      {pagoAAnular && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="anular-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="anular-title">Anular pago {pagoAAnular.codigoConstancia}</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar diálogo"
                onClick={() => setPagoAAnular(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="alert alert--warn">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                El pago de <strong>{formatSoles(pagoAAnular.monto)}</strong> pasará a estado{' '}
                <strong>Anulado</strong> sin borrarse del historial y el saldo del contrato se recalculará
                automáticamente.
              </span>
            </div>

            {anulacionError && (
              <div className="alert alert--error" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{anulacionError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmarAnulacion}>
              <div className="field">
                <label htmlFor="motivo-anulacion" className="field__label">
                  Motivo de anulación <span className="field__req">*</span>
                </label>
                <textarea
                  id="motivo-anulacion"
                  className="textarea"
                  placeholder="Describe el motivo de la anulación (ej. error en el monto digitado)"
                  value={motivoAnulacion}
                  onChange={(e) => setMotivoAnulacion(e.target.value)}
                  required
                />
              </div>

              <div className="btn-row" style={{ marginTop: 'var(--space-md)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setPagoAAnular(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn--danger" disabled={anulando}>
                  <Ban size={15} aria-hidden="true" />
                  <span>{anulando ? 'Anulando…' : 'Confirmar anulación'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal nuevo método de pago configurable (Admin - AUD-08) */}
      {showMetodoModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="nuevo-metodo-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="nuevo-metodo-title">Agregar método de pago</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar diálogo"
                onClick={() => setShowMetodoModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            {metodoError && (
              <div className="alert alert--error" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{metodoError}</span>
              </div>
            )}
            <form onSubmit={handleCrearMetodo}>
              <div className="field" style={{ marginBottom: 'var(--space-md)' }}>
                <label htmlFor="metodo-nombre" className="field__label">
                  Nombre del método <span className="field__req">*</span>
                </label>
                <input
                  id="metodo-nombre"
                  type="text"
                  className="input"
                  placeholder="ej. Izipay QR o Billetera Bim"
                  value={nuevoMetodoNombre}
                  onChange={(e) => setNuevoMetodoNombre(e.target.value)}
                  required
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={nuevoMetodoReqOp}
                  onChange={(e) => setNuevoMetodoReqOp(e.target.checked)}
                />
                <span>Exigir N.° de operación y validar duplicados (RF-14).</span>
              </label>
              <div className="btn-row" style={{ marginTop: 'var(--space-md)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setShowMetodoModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn--primary" disabled={creandoMetodo}>
                  <span>{creandoMetodo ? 'Guardando…' : 'Guardar método'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
