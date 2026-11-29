import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  RotateCcw,
  ShieldCheck,
  X
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { RespaldoItem } from '../types/models';
import { formatBytes, formatDateTimePE, formatSoles } from '../utils/format';

export function RespaldosPage() {
  const [respaldos, setRespaldos] = useState<RespaldoItem[]>([]);
  const [politica, setPolitica] = useState<{
    programacionCron: string;
    retencionDias: number;
    programadorActivo: boolean;
  } | null>(null);
  const [metricas, setMetricas] = useState<NonNullable<RespaldoItem['resumenRegistros']> | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<RespaldoItem | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.respaldos.listar();
      setRespaldos(res.data.respaldos);
      setPolitica(res.data.politica);
      setMetricas(res.data.metricasActuales);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la administración de respaldos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleGenerar = async () => {
    setBusyAction('generar');
    setError(null);
    setNotice(null);
    try {
      const res = await api.respaldos.generar();
      setNotice(`Respaldo ${res.data.respaldo.nombreArchivo} generado con verificación SHA-256.`);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo generar el respaldo.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerificar = async (nombreArchivo: string) => {
    setBusyAction(`verify-${nombreArchivo}`);
    setError(null);
    setNotice(null);
    try {
      const res = await api.respaldos.verificar(nombreArchivo);
      setNotice(
        `Prueba de integridad aprobada para ${res.data.nombreArchivo} (SHA-256: ${res.data.sha256.slice(0, 12)}…).`
      );
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'La verificación del respaldo falló.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestaurar = async () => {
    if (!confirmRestore) return;
    setBusyAction(`restore-${confirmRestore.nombreArchivo}`);
    setError(null);
    setNotice(null);
    try {
      const res = await api.respaldos.restaurar(confirmRestore.nombreArchivo);
      setNotice(
        `Base de datos restaurada desde ${res.data.archivoRestaurado}. Integridad: ${res.data.integridad}. Contratos: ${res.data.metricasRestauradas.contratos}, pagos vigentes: ${res.data.metricasRestauradas.pagosVigentes} (${formatSoles(res.data.metricasRestauradas.totalPagosVigentes)}).`
      );
      setConfirmRestore(null);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo restaurar el respaldo.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Respaldos y restauración</h1>
          <p className="page-header__desc">
            Genera copias de seguridad consistentes de la base de datos, verifica su integridad (prueba mensual) y restaura un punto anterior.
          </p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={busyAction !== null}
            onClick={() => void handleGenerar()}
          >
            <DatabaseBackup size={16} aria-hidden="true" />
            <span>{busyAction === 'generar' ? 'Generando…' : 'Generar respaldo ahora'}</span>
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

      {politica && (
        <div className="alert alert--info">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            <strong>Política automática (RNF-04):</strong> Programador diario{' '}
            {politica.programadorActivo ? 'activo' : 'desactivado'} (cron{' '}
            <span className="mono">{politica.programacionCron}</span>, hora Lima) con retención automática de{' '}
            <strong>{politica.retencionDias} días</strong>.
          </span>
        </div>
      )}

      {metricas && (
        <section className="stat-strip" aria-label="Estado actual de la base de datos">
          <div className="stat-item">
            <span className="stat-item__label">Clientes / Vehículos</span>
            <span className="stat-item__value">
              {metricas.clientes} / {metricas.vehiculos}
            </span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Contratos</span>
            <span className="stat-item__value">{metricas.contratos}</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Pagos vigentes</span>
            <span className="stat-item__value">{metricas.pagosVigentes}</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__label">Total acumulado vigente</span>
            <span className="stat-item__value stat-item__value--accent">
              {formatSoles(metricas.totalPagosVigentes)}
            </span>
          </div>
        </section>
      )}

      <section className="panel" aria-labelledby="respaldos-list-title">
        <h2 id="respaldos-list-title" className="panel__title">
          Respaldos disponibles ({respaldos.length})
        </h2>

        {loading ? (
          <div className="skeleton-stack" aria-busy="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : respaldos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Aún no se han generado respaldos</div>
            <p className="empty-state__desc">
              Pulsa Generar respaldo ahora para crear la primera copia verificable de la base de datos.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table data-table--responsive">
              <thead>
                <tr>
                  <th>Archivo</th>
                  <th>Tipo</th>
                  <th>Fecha</th>
                  <th className="num">Tamaño</th>
                  <th>Resumen registros</th>
                  <th>Última verificación</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {respaldos.map((r) => (
                  <tr key={r.nombreArchivo}>
                    <td data-label="Archivo" className="mono">
                      <div>{r.nombreArchivo}</div>
                      <div className="text-muted">SHA-256: {r.sha256.slice(0, 12)}…</div>
                    </td>
                    <td data-label="Tipo">{r.tipo}</td>
                    <td data-label="Fecha">{formatDateTimePE(r.fechaCreacion)}</td>
                    <td data-label="Tamaño" className="num">
                      {formatBytes(r.tamanoBytes)}
                    </td>
                    <td data-label="Resumen">
                      {r.resumenRegistros
                        ? `${r.resumenRegistros.contratos} contratos, ${r.resumenRegistros.pagosVigentes} pagos (${formatSoles(r.resumenRegistros.totalPagosVigentes)})`
                        : 'Archivo en disco'}
                    </td>
                    <td data-label="Verificación">
                      {r.ultimaVerificacion ? formatDateTimePE(r.ultimaVerificacion) : 'Pendiente'}
                    </td>
                    <td data-label="Acciones">
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          disabled={!r.existeEnDisco}
                          onClick={() => void api.respaldos.descargar(r.nombreArchivo)}
                        >
                          <Download size={14} aria-hidden="true" />
                          <span>Descargar</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          disabled={!r.existeEnDisco || busyAction !== null}
                          onClick={() => void handleVerificar(r.nombreArchivo)}
                        >
                          <ShieldCheck size={14} aria-hidden="true" />
                          <span>Verificar</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          disabled={!r.existeEnDisco || busyAction !== null}
                          onClick={() => setConfirmRestore(r)}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>Restaurar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {confirmRestore && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="restore-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="restore-title">Confirmar restauración</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar"
                onClick={() => setConfirmRestore(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="alert alert--warn">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                La base de datos activa se reemplazará con <strong>{confirmRestore.nombreArchivo}</strong>. Se
                guardará automáticamente una copia preventiva antes de restaurar.
              </span>
            </div>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn--ghost" onClick={() => setConfirmRestore(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--danger"
                disabled={busyAction !== null}
                onClick={() => void handleRestaurar()}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>{busyAction ? 'Restaurando…' : 'Restaurar base de datos'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
