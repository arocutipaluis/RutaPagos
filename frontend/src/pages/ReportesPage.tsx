import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, FileDown, FileSpreadsheet, Filter } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { Cliente, MetodoPago, ReporteIngresosResponse, SaldoPendienteItem } from '../types/models';
import { formatDateTimePE, formatSoles } from '../utils/format';

export function ReportesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const desde = searchParams.get('desde') || '';
  const hasta = searchParams.get('hasta') || '';
  const metodoPagoId = searchParams.get('metodoPagoId') || '';
  const clienteId = searchParams.get('clienteId') || '';
  const activeTab = searchParams.get('tab') === 'ingresos' ? 'ingresos' : 'saldos';

  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ingresos, setIngresos] = useState<ReporteIngresosResponse | null>(null);
  const [saldos, setSaldos] = useState<{
    cantidadContratosConSaldo: number;
    totalPorCobrar: number;
    items: SaldoPendienteItem[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filtros = {
        desde: desde || undefined,
        hasta: hasta || undefined,
        metodoPagoId: metodoPagoId ? Number(metodoPagoId) : undefined,
        clienteId: clienteId ? Number(clienteId) : undefined
      };

      const [mRes, cRes, iRes, sRes] = await Promise.all([
        api.pagos.listarMetodos(false),
        api.clientes.listar(),
        api.reportes.ingresos(filtros),
        api.reportes.saldosPendientes({ clienteId: filtros.clienteId })
      ]);

      setMetodos(mRes.data);
      setClientes(cRes.data);
      setIngresos(iRes.data);
      setSaldos(sRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los reportes.');
    } finally {
      setLoading(false);
    }
  }, [desde, hasta, metodoPagoId, clienteId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleExport = async (tipo: 'excel' | 'pdf') => {
    setExporting(tipo);
    setError(null);
    try {
      const filtros = {
        desde: desde || undefined,
        hasta: hasta || undefined,
        metodoPagoId: metodoPagoId ? Number(metodoPagoId) : undefined,
        clienteId: clienteId ? Number(clienteId) : undefined
      };
      if (tipo === 'excel') {
        await api.reportes.exportarExcel(filtros);
      } else {
        await api.reportes.exportarPdf(filtros);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo exportar el reporte.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Reportes y saldos</h1>
          <p className="page-header__desc">
            Consulta los ingresos vigentes del período por fecha, método y cliente, revisa los saldos pendientes y exporta en Excel o PDF.
          </p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--success"
            disabled={exporting !== null}
            onClick={() => void handleExport('excel')}
          >
            <FileSpreadsheet size={16} aria-hidden="true" />
            <span>{exporting === 'excel' ? 'Exportando…' : 'Exportar Excel'}</span>
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={exporting !== null}
            onClick={() => void handleExport('pdf')}
          >
            <FileDown size={16} aria-hidden="true" />
            <span>{exporting === 'pdf' ? 'Exportando…' : 'Exportar PDF'}</span>
          </button>
        </div>
      </header>

      {/* Filtros sincronizados con la URL (P4) */}
      <section className="toolbar" aria-label="Filtros de reporte">
        <div className="field">
          <label htmlFor="rep-desde" className="field__label">
            Desde
          </label>
          <input
            id="rep-desde"
            type="date"
            className="input input--mono"
            value={desde}
            onChange={(e) => updateParam('desde', e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="rep-hasta" className="field__label">
            Hasta
          </label>
          <input
            id="rep-hasta"
            type="date"
            className="input input--mono"
            value={hasta}
            onChange={(e) => updateParam('hasta', e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="rep-metodo" className="field__label">
            Método de pago
          </label>
          <select
            id="rep-metodo"
            className="select"
            value={metodoPagoId}
            onChange={(e) => updateParam('metodoPagoId', e.target.value)}
          >
            <option value="">Todos</option>
            {metodos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rep-cliente" className="field__label">
            Cliente
          </label>
          <select
            id="rep-cliente"
            className="select"
            value={clienteId}
            onChange={(e) => updateParam('clienteId', e.target.value)}
          >
            <option value="">Todos</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombresCompletos}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setSearchParams({ tab: activeTab }, { replace: true })}
        >
          <Filter size={15} aria-hidden="true" />
          <span>Limpiar</span>
        </button>
      </section>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading || !ingresos || !saldos ? (
        <div className="skeleton-stack" aria-busy="true">
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : (
        <>
          <section className="stat-strip" aria-label="Totales del reporte">
            <div className="stat-item">
              <span className="stat-item__label">Ingresos alquiler y penalidades</span>
              <span className="stat-item__value stat-item__value--accent">
                {formatSoles(ingresos.totalAlquilerYPenalidades)}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-item__label">Garantías recibidas</span>
              <span className="stat-item__value">{formatSoles(ingresos.totalGarantiasRecibidas)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-item__label">Saldo pendiente ({saldos.cantidadContratosConSaldo})</span>
              <span className="stat-item__value stat-item__value--error">
                {formatSoles(saldos.totalPorCobrar)}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-item__label">Total cobrado ({ingresos.cantidadPagos} pagos)</span>
              <span className="stat-item__value">{formatSoles(ingresos.totalIngresos)}</span>
            </div>
          </section>

          <section className="panel" aria-labelledby="desglose-metodos-title">
            <h2 id="desglose-metodos-title" className="panel__title">
              Ingresos vigentes por método de pago
            </h2>
            <div className="table-wrap">
              <table className="data-table data-table--responsive">
                <thead>
                  <tr>
                    <th>Método</th>
                    <th className="num">Cantidad de pagos</th>
                    <th className="num">Subtotal vigente</th>
                  </tr>
                </thead>
                <tbody>
                  {ingresos.totalesPorMetodo.map((m) => (
                    <tr key={m.metodoPagoId}>
                      <td data-label="Método">{m.nombre}</td>
                      <td data-label="Cantidad" className="num">
                        {m.cantidad}
                      </td>
                      <td data-label="Subtotal" className="num">
                        {formatSoles(m.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="row--highlight">
                    <td data-label="Total">Total de ingresos del período</td>
                    <td data-label="Pagos" className="num">
                      {ingresos.cantidadPagos}
                    </td>
                    <td data-label="Total" className="num">
                      {formatSoles(ingresos.totalIngresos)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="tabs" role="tablist" aria-label="Vistas del reporte">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'saldos'}
                className={`tab-btn ${activeTab === 'saldos' ? 'tab-btn--active' : ''}`}
                onClick={() => updateParam('tab', 'saldos')}
              >
                Saldos pendientes ({saldos.cantidadContratosConSaldo})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ingresos'}
                className={`tab-btn ${activeTab === 'ingresos' ? 'tab-btn--active' : ''}`}
                onClick={() => updateParam('tab', 'ingresos')}
              >
                Ingresos vigentes ({ingresos.cantidadPagos})
              </button>
            </div>

            {activeTab === 'saldos' ? (
              saldos.items.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state__title">Sin saldos pendientes</div>
                  <p className="empty-state__desc">
                    Todos los contratos filtrados se encuentran completamente saldados.
                  </p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table data-table--responsive">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Contrato</th>
                        <th>Vehículo</th>
                        <th className="num">Total exigible</th>
                        <th className="num">Pagado</th>
                        <th className="num">Saldo (S/)</th>
                        <th className="num">Días deuda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldos.items.map((item) => (
                        <tr key={item.contratoId}>
                          <td data-label="Cliente">
                            <div>{item.clienteNombre}</div>
                            <div className="text-muted mono">{item.clienteDocumento}</div>
                          </td>
                          <td data-label="Contrato" className="mono">
                            {item.contratoCodigo}
                          </td>
                          <td data-label="Vehículo">{item.vehiculo}</td>
                          <td data-label="Total exigible" className="num">
                            {formatSoles(item.totalExigible)}
                          </td>
                          <td data-label="Pagado" className="num">
                            {formatSoles(item.totalPagado)}
                          </td>
                          <td data-label="Saldo (S/)" className="num text-error">
                            {formatSoles(item.saldoPendiente)}
                          </td>
                          <td data-label="Días deuda" className="num">
                            {item.diasAntiguedadDeuda} d
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : ingresos.pagos.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__title">Sin pagos vigentes en este período</div>
                <p className="empty-state__desc">
                  Ajusta el rango de fechas o los filtros de método y cliente para consultar otros movimientos.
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
                      <th>Registrado por</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ingresos.pagos.map((p) => (
                      <tr key={p.id}>
                        <td data-label="Constancia" className="mono">
                          {p.codigoConstancia}
                        </td>
                        <td data-label="Fecha">{formatDateTimePE(p.fechaPago)}</td>
                        <td data-label="Contrato" className="mono">
                          {p.contratoCodigo}
                        </td>
                        <td data-label="Cliente">{p.clienteNombre}</td>
                        <td data-label="Tipo">{p.tipo}</td>
                        <td data-label="Método">{p.metodoNombre}</td>
                        <td data-label="N.° operación" className="mono">
                          {p.nroOperacion || '—'}
                        </td>
                        <td data-label="Monto" className="num">
                          {formatSoles(p.monto)}
                        </td>
                        <td data-label="Registrado por">{p.usuarioNombre}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
