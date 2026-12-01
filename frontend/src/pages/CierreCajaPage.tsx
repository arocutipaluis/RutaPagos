import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, RefreshCw } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import type { CierreCajaHistorial, ResumenCierreDia } from '../types/models';
import { formatDateTimePE, formatSoles, todayInputDate } from '../utils/format';

export function CierreCajaPage() {
  const { user } = useAuth();
  const [fecha, setFecha] = useState(todayInputDate());
  const [resumen, setResumen] = useState<ResumenCierreDia | null>(null);
  const [historial, setHistorial] = useState<CierreCajaHistorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [contados, setContados] = useState<Record<number, string>>({});
  const [observaciones, setObservaciones] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<{ diferencia: number; fecha: string } | null>(null);

  const cargar = useCallback(async (fechaConsulta: string) => {
    setLoading(true);
    setError(null);
    try {
      const [resDia, hist] = await Promise.all([
        api.cierreCaja.resumen(fechaConsulta),
        api.cierreCaja.historial()
      ]);
      setResumen(resDia.data);
      setHistorial(hist.data);

      const initialContados: Record<number, string> = {};
      for (const det of resDia.data.detalles) {
        initialContados[det.metodoPagoId] = det.esperado.toFixed(2);
      }
      setContados(initialContados);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar el cierre de caja.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar(fecha);
  }, [fecha, cargar]);

  // Cálculo en vivo de contado vs esperado por método y total (RF-04 / P3)
  const filasCalculadas = useMemo(() => {
    if (!resumen) return [];
    return resumen.detalles.map((d) => {
      const raw = contados[d.metodoPagoId];
      const contadoNum = raw !== undefined && raw !== '' ? Number(raw) : d.esperado;
      const validContado = Number.isFinite(contadoNum) && contadoNum >= 0 ? contadoNum : 0;
      const diff = Math.round((validContado - d.esperado) * 100) / 100;
      return {
        ...d,
        contadoLive: validContado,
        diferenciaLive: diff,
        tieneDiferenciaLive: diff !== 0
      };
    });
  }, [resumen, contados]);

  const totales = useMemo(() => {
    const totalEsperado = filasCalculadas.reduce((acc, f) => acc + f.esperado, 0);
    const totalContado = filasCalculadas.reduce((acc, f) => acc + f.contadoLive, 0);
    const totalDiferencia = Math.round((totalContado - totalEsperado) * 100) / 100;
    const hayAlerta = totalDiferencia !== 0 || filasCalculadas.some((f) => f.tieneDiferenciaLive);
    return { totalEsperado, totalContado, totalDiferencia, hayAlerta };
  }, [filasCalculadas]);

  const handleCerrarCaja = async (e: FormEvent) => {
    e.preventDefault();
    if (!resumen) return;
    setError(null);
    setSavedBanner(null);

    const efectivoRow = filasCalculadas.find((f) => f.codigo === 'efectivo');
    const efectivoContado = efectivoRow ? efectivoRow.contadoLive : 0;

    const contadosPorMetodo: Record<string, number> = {};
    for (const f of filasCalculadas) {
      contadosPorMetodo[String(f.metodoPagoId)] = f.contadoLive;
    }

    setSaving(true);
    try {
      const res = await api.cierreCaja.registrar({
        fecha,
        efectivoContado,
        contadosPorMetodo,
        observaciones: observaciones.trim() || undefined
      });
      setSavedBanner({
        diferencia: res.data.cierre.totalDiferencia,
        fecha: res.data.cierre.fecha
      });
      setObservaciones('');
      await cargar(fecha);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el cierre de caja.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Cierre de caja diario</h1>
          <p className="page-header__desc">
            Consolida los pagos vigentes por método del día y compara contra el efectivo físico contado.
          </p>
        </div>
        <div className="page-header__actions">
          <button type="button" className="btn btn--ghost" onClick={() => void cargar(fecha)}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>Recalcular</span>
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="field">
          <label htmlFor="cierre-fecha" className="field__label">
            Fecha de cierre
          </label>
          <input
            id="cierre-fecha"
            type="date"
            className="input input--mono"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
        </div>
        <div className="field">
          <span className="field__label">Responsable</span>
          <div className="input" aria-readonly="true" style={{ background: 'var(--color-paper-3)' }}>
            {user?.nombreCompleto} ({user?.username})
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {savedBanner && (
        <div
          className={`alert ${savedBanner.diferencia !== 0 ? 'alert--warn' : 'alert--success'}`}
          role="status"
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            Cierre de caja del <strong>{savedBanner.fecha}</strong> registrado correctamente. Diferencia
            registrada: <strong className="mono">{formatSoles(savedBanner.diferencia)}</strong>.
          </span>
        </div>
      )}

      {loading || !resumen ? (
        <div className="skeleton-stack" aria-busy="true">
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : (
        <>
          <section className="panel" aria-labelledby="tabla-cierre-title">
            <h2 id="tabla-cierre-title" className="panel__title">
              Consolidado por método de pago ({resumen.cantidadPagosVigentes} pagos vigentes)
            </h2>

            {resumen.yaExisteCierreFecha && (
              <div className="alert alert--warn" role="status">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  Ya existe{resumen.cierresPreviosDelDia === 1 ? '' : 'n'}{' '}
                  <strong>{resumen.cierresPreviosDelDia}</strong> cierre(s) registrado(s) para el{' '}
                  <strong className="mono">{resumen.fecha}</strong>. Revisa el historial inferior antes de emitir otro cierre.
                </span>
              </div>
            )}

            {totales.hayAlerta && (
              <div className="alert alert--error" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  La diferencia no es S/ 0.00 ({formatSoles(totales.totalDiferencia)}). Revisa los pagos
                  registrados del día y consigna el detalle en observaciones.
                </span>
              </div>
            )}

            <form onSubmit={handleCerrarCaja}>
              <div className="table-wrap">
                <table className="data-table data-table--responsive">
                  <thead>
                    <tr>
                      <th>Método</th>
                      <th className="num">Pagos</th>
                      <th className="num">Esperado</th>
                      <th className="num">Contado (S/)</th>
                      <th className="num">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filasCalculadas.map((row) => (
                      <tr
                        key={row.metodoPagoId}
                        className={row.tieneDiferenciaLive ? 'row--diff-error' : undefined}
                      >
                        <td data-label="Método" style={{ fontWeight: 500 }}>
                          {row.nombre}
                        </td>
                        <td data-label="Pagos" className="num">
                          {row.cantidadPagos}
                        </td>
                        <td data-label="Esperado" className="num">
                          {formatSoles(row.esperado)}
                        </td>
                        <td data-label="Contado (S/)" className="num">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            aria-label={`Monto contado para ${row.nombre}`}
                            className="input input--mono"
                            style={{ maxWidth: '150px', marginInlineStart: 'auto', textAlign: 'right' }}
                            value={contados[row.metodoPagoId] ?? ''}
                            onChange={(e) =>
                              setContados((prev) => ({
                                ...prev,
                                [row.metodoPagoId]: e.target.value
                              }))
                            }
                          />
                        </td>
                        <td
                          data-label="Diferencia"
                          className={`num ${row.tieneDiferenciaLive ? 'text-error' : 'text-success'}`}
                        >
                          {formatSoles(row.diferenciaLive)}
                        </td>
                      </tr>
                    ))}
                    <tr className={totales.hayAlerta ? 'row--diff-error' : 'row--highlight'}>
                      <td data-label="Total">
                        <strong>TOTAL</strong>
                      </td>
                      <td data-label="Pagos" className="num">
                        <strong>{resumen.cantidadPagosVigentes}</strong>
                      </td>
                      <td data-label="Esperado" className="num">
                        <strong>{formatSoles(totales.totalEsperado)}</strong>
                      </td>
                      <td data-label="Contado" className="num">
                        <strong>{formatSoles(totales.totalContado)}</strong>
                      </td>
                      <td
                        data-label="Diferencia total"
                        className={`num ${totales.hayAlerta ? 'text-error' : 'text-success'}`}
                      >
                        <strong>{formatSoles(totales.totalDiferencia)}</strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="field" style={{ marginTop: 'var(--space-md)' }}>
                <label htmlFor="cierre-obs" className="field__label">
                  Observaciones
                </label>
                <textarea
                  id="cierre-obs"
                  className="textarea"
                  placeholder="Registra cualquier aclaración sobre sobrantes, faltantes o billetes pendientes"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                />
              </div>

              <div className="btn-row" style={{ marginTop: 'var(--space-md)' }}>
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  <Calculator size={16} aria-hidden="true" />
                  <span>{saving ? 'Guardando cierre…' : 'Cerrar caja'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="panel" aria-labelledby="historial-cierres-title">
            <h2 id="historial-cierres-title" className="panel__title">
              Historial de cierres de caja
            </h2>
            {historial.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__title">Sin cierres registrados</div>
                <p className="empty-state__desc">
                  Al presionar Cerrar caja al final de la jornada, el consolidado quedará archivado aquí.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--responsive">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Responsable</th>
                      <th className="num">Esperado</th>
                      <th className="num">Efectivo contado</th>
                      <th className="num">Diferencia</th>
                      <th>Observaciones</th>
                      <th>Registro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historial.map((h) => (
                      <tr key={h.id} className={h.totalDiferencia !== 0 ? 'row--diff-error' : undefined}>
                        <td data-label="Fecha" className="mono">
                          {h.fecha}
                        </td>
                        <td data-label="Responsable">{h.usuario.nombreCompleto}</td>
                        <td data-label="Esperado" className="num">
                          {formatSoles(h.totalEsperado)}
                        </td>
                        <td data-label="Efectivo contado" className="num">
                          {formatSoles(h.totalContadoEfectivo)}
                        </td>
                        <td
                          data-label="Diferencia"
                          className={`num ${h.totalDiferencia !== 0 ? 'text-error' : 'text-success'}`}
                        >
                          {formatSoles(h.totalDiferencia)}
                        </td>
                        <td data-label="Observaciones">{h.observaciones || '—'}</td>
                        <td data-label="Registro">{formatDateTimePE(h.createdAt)}</td>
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
