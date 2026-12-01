import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  ShieldCheck,
  X
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import type { Cliente, Contrato, Vehiculo } from '../types/models';
import { formatDatePE, formatDateTimePE, formatSoles, TIPO_PAGO_LABELS, todayInputDate } from '../utils/format';

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function calcDaysPreview(startStr: string, endStr: string): number {
  const s = new Date(`${startStr}T00:00:00Z`);
  const e = new Date(`${endStr}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  const diff = Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000));
  if (diff < 0) return -1;
  return diff === 0 ? 1 : diff;
}

export function ContratosPage() {
  const { isAdmin } = useAuth();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [estadoFiltro, setEstadoFiltro] = useState('TODOS');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulario nuevo contrato (RF-07)
  const [showNewForm, setShowNewForm] = useState(false);
  const [clienteId, setClienteId] = useState('');
  const [vehiculoId, setVehiculoId] = useState('');
  const [fechaInicio, setFechaInicio] = useState(todayInputDate());
  const [fechaFin, setFechaFin] = useState(addDays(todayInputDate(), 3));
  const [tarifaDiaria, setTarifaDiaria] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [savingContract, setSavingContract] = useState(false);

  // Formulario penalidad (RF-08)
  const [penConcepto, setPenConcepto] = useState('');
  const [penMonto, setPenMonto] = useState('');
  const [penObs, setPenObs] = useState('');
  const [savingPen, setSavingPen] = useState(false);

  // Modal devolucion de garantia (RF-08)
  const [garantiaADevolver, setGarantiaADevolver] = useState<{ id: number; monto: number } | null>(null);
  const [obsDevolucion, setObsDevolucion] = useState('');
  const [devolviendo, setDevolviendo] = useState(false);

  // Modal anulacion de pago (RF-10)
  const [pagoAAnular, setPagoAAnular] = useState<{ id: number; codigo: string; monto: number } | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ctRes, clRes, vRes] = await Promise.all([
        api.contratos.listar({
          estado: estadoFiltro !== 'TODOS' ? estadoFiltro : undefined,
          search: search.trim() || undefined
        }),
        api.clientes.listar(),
        api.vehiculos.listar()
      ]);
      setContratos(ctRes.data);
      setClientes(clRes.data);
      setVehiculos(vRes.data);

      setSelectedId((prev) => {
        if (prev && ctRes.data.some((c) => c.id === prev)) return prev;
        return ctRes.data[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los contratos.');
    } finally {
      setLoading(false);
    }
  }, [estadoFiltro, search]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const vehiculosDisponibles = useMemo(
    () => vehiculos.filter((v) => v.estado === 'DISPONIBLE'),
    [vehiculos]
  );

  const selectedContract = useMemo(
    () => contratos.find((c) => c.id === selectedId) || null,
    [contratos, selectedId]
  );

  const diasPreview = calcDaysPreview(fechaInicio, fechaFin);
  const tarifaNum = Number(tarifaDiaria);
  const totalPreview =
    diasPreview > 0 && Number.isFinite(tarifaNum) && tarifaNum > 0
      ? Math.round(diasPreview * tarifaNum * 100) / 100
      : 0;

  const handleSelectVehicle = (vId: string) => {
    setVehiculoId(vId);
    const v = vehiculos.find((item) => String(item.id) === vId);
    if (v) setTarifaDiaria(String(v.tarifaDiaria));
  };

  const handleCrearContrato = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!clienteId || !vehiculoId) {
      setError('Selecciona un cliente y un vehículo disponible.');
      return;
    }
    if (diasPreview < 0) {
      setError('La fecha de fin no puede ser anterior a la fecha de inicio.');
      return;
    }

    setSavingContract(true);
    try {
      const res = await api.contratos.crear({
        clienteId: Number(clienteId),
        vehiculoId: Number(vehiculoId),
        fechaInicio: `${fechaInicio}T09:00:00-05:00`,
        fechaFin: `${fechaFin}T09:00:00-05:00`,
        tarifaDiaria: Number.isFinite(tarifaNum) && tarifaNum > 0 ? tarifaNum : undefined,
        observaciones: observaciones.trim() || undefined
      });
      setNotice(
        `Contrato ${res.data.codigo} registrado como Vigente por ${formatSoles(res.data.montoAlquiler)} (${res.data.dias} días).`
      );
      setShowNewForm(false);
      setVehiculoId('');
      setTarifaDiaria('');
      setObservaciones('');
      setSelectedId(res.data.id);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el contrato.');
    } finally {
      setSavingContract(false);
    }
  };

  const handleCambiarEstado = async (id: number, estado: 'VIGENTE' | 'FINALIZADO' | 'CANCELADO') => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.contratos.cambiarEstado(id, estado);
      setNotice(`Contrato ${res.data.codigo} actualizado a estado ${estado}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado del contrato.');
    }
  };

  const handleRegistrarPenalidad = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedContract) return;
    setError(null);
    setNotice(null);

    const montoNum = Number(penMonto);
    if (!penConcepto.trim() || !Number.isFinite(montoNum) || montoNum <= 0) {
      setError('Ingresa el concepto y un monto válido para la penalidad.');
      return;
    }

    setSavingPen(true);
    try {
      await api.pagos.registrarPenalidad(selectedContract.id, {
        concepto: penConcepto.trim(),
        monto: montoNum,
        observacion: penObs.trim() || undefined
      });
      setNotice(`Penalidad de ${formatSoles(montoNum)} agregada al contrato ${selectedContract.codigo}.`);
      setPenConcepto('');
      setPenMonto('');
      setPenObs('');
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar la penalidad.');
    } finally {
      setSavingPen(false);
    }
  };

  const handleDevolverGarantia = async (e: FormEvent) => {
    e.preventDefault();
    if (!garantiaADevolver) return;
    setError(null);
    setDevolviendo(true);
    try {
      await api.pagos.devolverGarantia(garantiaADevolver.id, obsDevolucion.trim() || undefined);
      setNotice(`Garantía de ${formatSoles(garantiaADevolver.monto)} marcada como Devuelta.`);
      setGarantiaADevolver(null);
      setObsDevolucion('');
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar la devolución de garantía.');
    } finally {
      setDevolviendo(false);
    }
  };

  const handleAnularPago = async (e: FormEvent) => {
    e.preventDefault();
    if (!pagoAAnular) return;
    setError(null);
    setAnulando(true);
    try {
      await api.pagos.anular(pagoAAnular.id, motivoAnulacion.trim());
      setNotice(`Pago ${pagoAAnular.codigo} anulado lógicamente y saldo recalculado.`);
      setPagoAAnular(null);
      setMotivoAnulacion('');
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo anular el pago.');
    } finally {
      setAnulando(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Contratos de alquiler</h1>
          <p className="page-header__desc">
            Crea contratos calculando el total por días y tarifa diaria, controla garantías retenidas/devueltas y registra penalidades.
          </p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setShowNewForm((prev) => !prev)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{showNewForm ? 'Ocultar formulario' : 'Nuevo contrato'}</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="alert alert--success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {showNewForm && (
        <section className="panel" aria-labelledby="nuevo-contrato-title">
          <h2 id="nuevo-contrato-title" className="panel__title">
            Registrar nuevo contrato
          </h2>
          <form onSubmit={handleCrearContrato}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="ct-cliente" className="field__label">
                  Cliente <span className="field__req">*</span>
                </label>
                <select
                  id="ct-cliente"
                  className="select"
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                  required
                >
                  <option value="">Selecciona un cliente</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombresCompletos} ({c.tipoDocumento} {c.nroDocumento})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="ct-vehiculo" className="field__label">
                  Vehículo disponible <span className="field__req">*</span>
                </label>
                <select
                  id="ct-vehiculo"
                  className="select"
                  value={vehiculoId}
                  onChange={(e) => handleSelectVehicle(e.target.value)}
                  required
                >
                  <option value="">Selecciona un vehículo ({vehiculosDisponibles.length} disponibles)</option>
                  {vehiculos.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.estado !== 'DISPONIBLE'}>
                      {v.placa} - {v.marca} {v.modelo} - {formatSoles(v.tarifaDiaria)}/día ({v.estado})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="ct-inicio" className="field__label">
                  Fecha de inicio <span className="field__req">*</span>
                </label>
                <input
                  id="ct-inicio"
                  type="date"
                  className="input input--mono"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="ct-fin" className="field__label">
                  Fecha de fin <span className="field__req">*</span>
                </label>
                <input
                  id="ct-fin"
                  type="date"
                  className="input input--mono"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="ct-tarifa" className="field__label">
                  Tarifa diaria (S/) <span className="field__req">*</span>
                </label>
                <input
                  id="ct-tarifa"
                  type="number"
                  step="0.01"
                  min="1"
                  className="input input--mono"
                  value={tarifaDiaria}
                  onChange={(e) => setTarifaDiaria(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <span className="field__label">Total calculado automáticamente</span>
                <div className="well well--accent" style={{ minHeight: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{diasPreview > 0 ? `${diasPreview} días` : 'Rango inválido'}</span>
                  <strong className="mono">{formatSoles(totalPreview)}</strong>
                </div>
              </div>

              <div className="field form-span-full">
                <label htmlFor="ct-obs" className="field__label">
                  Observaciones del contrato
                </label>
                <input
                  id="ct-obs"
                  type="text"
                  className="input"
                  placeholder="Condiciones de entrega, destino o acuerdos adicionales"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                />
              </div>
            </div>

            <div className="btn-row" style={{ marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn--primary" disabled={savingContract}>
                <FileSpreadsheet size={16} aria-hidden="true" />
                <span>{savingContract ? 'Guardando…' : 'Guardar contrato Vigente'}</span>
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setShowNewForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="toolbar" aria-label="Filtrar contratos">
        <div className="field">
          <label htmlFor="ct-search" className="field__label">
            Buscar contrato, cliente o placa
          </label>
          <input
            id="ct-search"
            type="search"
            className="input"
            placeholder="ej. CT-0001 o V4A-218"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="ct-estado" className="field__label">
            Estado
          </label>
          <select
            id="ct-estado"
            className="select"
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value)}
          >
            <option value="TODOS">Todos</option>
            <option value="VIGENTE">Vigente</option>
            <option value="FINALIZADO">Finalizado</option>
            <option value="CANCELADO">Cancelado</option>
          </select>
        </div>
      </section>

      {loading ? (
        <div className="skeleton-stack" aria-busy="true">
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : (
        <>
          <section className="panel">
            {contratos.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__title">No se encontraron contratos</div>
                <p className="empty-state__desc">
                  Cambia el filtro o registra un nuevo contrato con el botón superior.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--responsive">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Cliente</th>
                      <th>Vehículo</th>
                      <th>Fechas</th>
                      <th className="num">Total exigible</th>
                      <th className="num">Pagado</th>
                      <th className="num">Saldo</th>
                      <th>Estado</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contratos.map((c) => (
                      <tr
                        key={c.id}
                        className={selectedId === c.id ? 'row--highlight' : undefined}
                      >
                        <td data-label="Código" className="mono nowrap">
                          {c.codigo}
                        </td>
                        <td data-label="Cliente">{c.cliente.nombresCompletos}</td>
                        <td data-label="Vehículo">
                          <span className="mono">{c.vehiculo.placa}</span> {c.vehiculo.marca} {c.vehiculo.modelo}
                        </td>
                        <td data-label="Fechas">
                          {formatDatePE(c.fechaInicio)} a {formatDatePE(c.fechaFin)} ({c.dias} d)
                        </td>
                        <td data-label="Total exigible" className="num">
                          {formatSoles(c.resumenFinanciero.totalExigible)}
                        </td>
                        <td data-label="Pagado" className="num">
                          {formatSoles(c.resumenFinanciero.totalPagado)}
                        </td>
                        <td
                          data-label="Saldo"
                          className={`num ${c.resumenFinanciero.saldoPendiente > 0 ? 'text-error' : 'text-success'}`}
                        >
                          {formatSoles(c.resumenFinanciero.saldoPendiente)}
                        </td>
                        <td data-label="Estado">
                          <span
                            className={`status ${
                              c.estado === 'VIGENTE'
                                ? 'status--accent'
                                : c.estado === 'FINALIZADO'
                                  ? 'status--ok'
                                  : 'status--muted'
                            }`}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td data-label="Detalle">
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setSelectedId(c.id)}
                          >
                            Ver ficha
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Ficha detallada del contrato seleccionado: Garantías, Penalidades y Pagos */}
          {selectedContract && (
            <section className="panel" aria-labelledby="ficha-contrato-title">
              <div className="page-header" style={{ marginBottom: 'var(--space-md)' }}>
                <div className="page-header__copy">
                  <h2 id="ficha-contrato-title" style={{ fontSize: 'var(--text-xl)' }}>
                    Ficha {selectedContract.codigo} - {selectedContract.cliente.nombresCompletos}
                  </h2>
                  <p className="page-header__desc">
                    Vehículo {selectedContract.vehiculo.placa} ({selectedContract.vehiculo.marca}{' '}
                    {selectedContract.vehiculo.modelo}) - Tarifa {formatSoles(selectedContract.tarifaDiaria)}/día
                    por {selectedContract.dias} días.
                  </p>
                </div>
                {selectedContract.estado === 'VIGENTE' && (
                  <div className="page-header__actions">
                    <button
                      type="button"
                      className="btn btn--sm btn--success"
                      onClick={() => void handleCambiarEstado(selectedContract.id, 'FINALIZADO')}
                    >
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>Finalizar contrato</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn--sm btn--danger"
                        onClick={() => void handleCambiarEstado(selectedContract.id, 'CANCELADO')}
                      >
                        <Ban size={14} aria-hidden="true" />
                        <span>Cancelar</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid-2">
                {/* Garantías (RF-08) */}
                <div className="well">
                  <h3 style={{ marginBottom: 'var(--space-sm)' }}>Garantías en custodia</h3>
                  {selectedContract.garantias.length === 0 ? (
                    <p className="text-muted">
                      Sin garantías registradas. Para registrar una garantía retenida, elige tipo Garantía en Registrar pago.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                      {selectedContract.garantias.map((g) => (
                        <div
                          key={g.id}
                          style={{
                            paddingBlock: 'var(--space-xs)',
                            borderBottom: '1px solid var(--color-rule-2)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 'var(--space-sm)',
                            flexWrap: 'wrap'
                          }}
                        >
                          <div>
                            <div className="mono" style={{ fontWeight: 600 }}>
                              {formatSoles(g.monto)}
                            </div>
                            <div className="text-muted">
                              Retenida: {formatDateTimePE(g.fechaRetencion)} por {g.usuarioRetencion.nombreCompleto}
                            </div>
                            {g.estado === 'DEVUELTA' && g.fechaDevolucion && (
                              <div className="text-success" style={{ fontSize: 'var(--text-xs)' }}>
                                Devuelta: {formatDateTimePE(g.fechaDevolucion)} por{' '}
                                {g.usuarioDevolucion?.nombreCompleto || '—'}
                              </div>
                            )}
                          </div>
                          <div>
                            {g.estado === 'RETENIDA' ? (
                              <button
                                type="button"
                                className="btn btn--sm btn--primary"
                                onClick={() => {
                                  setGarantiaADevolver({ id: g.id, monto: g.monto });
                                  setObsDevolucion('');
                                }}
                              >
                                <RotateCcw size={14} aria-hidden="true" />
                                <span>Devolver garantía</span>
                              </button>
                            ) : g.estado === 'ANULADA' ? (
                              <span className="status status--error">
                                <Ban size={14} aria-hidden="true" />
                                <span>Anulada</span>
                              </span>
                            ) : (
                              <span className="status status--ok">
                                <ShieldCheck size={14} aria-hidden="true" />
                                <span>Devuelta</span>
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Penalidades y cobros adicionales (RF-08) */}
                <div className="well">
                  <h3 style={{ marginBottom: 'var(--space-sm)' }}>Penalidades y cobros adicionales</h3>
                  <form onSubmit={handleRegistrarPenalidad} style={{ marginBottom: 'var(--space-md)' }}>
                    <div className="form-grid">
                      <div className="field">
                        <label htmlFor="pen-concepto" className="field__label">
                          Concepto
                        </label>
                        <input
                          id="pen-concepto"
                          type="text"
                          className="input"
                          placeholder="ej. Retraso en entrega"
                          value={penConcepto}
                          onChange={(e) => setPenConcepto(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="pen-monto" className="field__label">
                          Monto (S/)
                        </label>
                        <input
                          id="pen-monto"
                          type="number"
                          step="0.01"
                          min="0.01"
                          className="input input--mono"
                          placeholder="0.00"
                          value={penMonto}
                          onChange={(e) => setPenMonto(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field form-span-full">
                        <label htmlFor="pen-obs" className="field__label">
                          Detalle opcional
                        </label>
                        <input
                          id="pen-obs"
                          type="text"
                          className="input"
                          value={penObs}
                          onChange={(e) => setPenObs(e.target.value)}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="btn btn--sm"
                      style={{ marginTop: 'var(--space-sm)' }}
                      disabled={savingPen}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>{savingPen ? 'Agregando…' : 'Agregar penalidad al saldo'}</span>
                    </button>
                  </form>

                  {selectedContract.penalidades.length === 0 ? (
                    <p className="text-muted">Sin penalidades registradas en este contrato.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                      {selectedContract.penalidades.map((pen) => (
                        <div
                          key={pen.id}
                          style={{
                            paddingBlock: 'var(--space-xs)',
                            borderTop: '1px solid var(--color-rule-2)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 'var(--space-xs)'
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 500 }}>{pen.concepto}</div>
                            <div className="text-muted">
                              {formatDatePE(pen.fechaRegistro)} - {pen.estado}
                            </div>
                          </div>
                          <div className="btn-row">
                            <span className="mono">{formatSoles(pen.monto)}</span>
                            {isAdmin && pen.estado !== 'ANULADA' && (
                              <button
                                type="button"
                                className="btn btn--sm btn--ghost"
                                onClick={async () => {
                                  await api.pagos.anularPenalidad(pen.id);
                                  await cargar();
                                }}
                              >
                                Anular
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pagos del contrato */}
              <div style={{ marginTop: 'var(--space-lg)' }}>
                <h3 style={{ marginBottom: 'var(--space-sm)' }}>Historial de pagos del contrato</h3>
                {selectedContract.pagos.length === 0 ? (
                  <p className="text-muted">Aún no se registran pagos para este contrato.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table data-table--responsive">
                      <thead>
                        <tr>
                          <th>Constancia</th>
                          <th>Fecha</th>
                          <th>Tipo</th>
                          <th>Método</th>
                          <th>N.° operación</th>
                          <th className="num">Monto</th>
                          <th>Estado</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedContract.pagos.map((p) => (
                          <tr key={p.id} className={p.anulado ? 'row--voided' : undefined}>
                            <td data-label="Constancia" className="mono nowrap">
                              {p.codigoConstancia}
                            </td>
                            <td data-label="Fecha">{formatDateTimePE(p.fechaPago)}</td>
                            <td data-label="Tipo">{TIPO_PAGO_LABELS[p.tipo] || p.tipo}</td>
                            <td data-label="Método">{p.metodoPago.nombre}</td>
                            <td data-label="N.° operación" className="mono">
                              {p.nroOperacion || '—'}
                            </td>
                            <td data-label="Monto" className="num">
                              {formatSoles(p.monto)}
                            </td>
                            <td data-label="Estado" className="no-strike">
                              {p.anulado ? `Anulado (${p.motivoAnulacion || ''})` : 'Vigente'}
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
                                      setPagoAAnular({
                                        id: p.id,
                                        codigo: p.codigoConstancia,
                                        monto: p.monto
                                      });
                                      setMotivoAnulacion('');
                                    }}
                                  >
                                    Anular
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
              </div>
            </section>
          )}
        </>
      )}

      {/* Modal devolver garantía */}
      {garantiaADevolver && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dev-garantia-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="dev-garantia-title">Devolver garantía</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar"
                onClick={() => setGarantiaADevolver(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleDevolverGarantia}>
              <p style={{ marginBottom: 'var(--space-md)' }}>
                Se registrará la devolución de <strong>{formatSoles(garantiaADevolver.monto)}</strong> con fecha,
                hora y tu usuario en bitácora.
              </p>
              <div className="field">
                <label htmlFor="obs-dev" className="field__label">
                  Observación de entrega
                </label>
                <textarea
                  id="obs-dev"
                  className="textarea"
                  placeholder="ej. Vehículo devuelto sin daños y tanque conforme"
                  value={obsDevolucion}
                  onChange={(e) => setObsDevolucion(e.target.value)}
                />
              </div>
              <div className="btn-row" style={{ marginTop: 'var(--space-md)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setGarantiaADevolver(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn--primary" disabled={devolviendo}>
                  {devolviendo ? 'Registrando…' : 'Confirmar devolución'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal anulación de pago */}
      {pagoAAnular && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="anular-ct-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="anular-ct-title">Anular pago {pagoAAnular.codigo}</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar"
                onClick={() => setPagoAAnular(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAnularPago}>
              <div className="field">
                <label htmlFor="motivo-ct" className="field__label">
                  Motivo obligatorio <span className="field__req">*</span>
                </label>
                <textarea
                  id="motivo-ct"
                  className="textarea"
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
                  {anulando ? 'Anulando…' : 'Confirmar anulación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
