import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { BitacoraItem } from '../types/models';
import { formatDateTimePE, formatDetalleBitacora } from '../utils/format';

export function BitacoraPage() {
  const [items, setItems] = useState<BitacoraItem[]>([]);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [entidad, setEntidad] = useState('');
  const [accion, setAccion] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.bitacora.listar({
        desde: desde || undefined,
        hasta: hasta || undefined,
        entidad: entidad || undefined,
        accion: accion.trim() || undefined
      });
      setItems(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la bitácora.');
    } finally {
      setLoading(false);
    }
  }, [desde, hasta, entidad, accion]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Bitácora de auditoría</h1>
          <p className="page-header__desc">
            Registro inmutable de quién realizó cada operación (registros, modificaciones, anulaciones, accesos y respaldos) con fecha y hora.
          </p>
        </div>
        <div className="page-header__actions">
          <button type="button" className="btn btn--ghost" onClick={() => void cargar()}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>Actualizar</span>
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="field">
          <label htmlFor="bit-desde" className="field__label">
            Desde
          </label>
          <input
            id="bit-desde"
            type="date"
            className="input input--mono"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="bit-hasta" className="field__label">
            Hasta
          </label>
          <input
            id="bit-hasta"
            type="date"
            className="input input--mono"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="bit-entidad" className="field__label">
            Entidad
          </label>
          <select
            id="bit-entidad"
            className="select"
            value={entidad}
            onChange={(e) => setEntidad(e.target.value)}
          >
            <option value="">Todas</option>
            <option value="Pago">Pago</option>
            <option value="Contrato">Contrato</option>
            <option value="Garantia">Garantía</option>
            <option value="Penalidad">Penalidad</option>
            <option value="CierreCaja">Cierre de caja</option>
            <option value="Cliente">Cliente</option>
            <option value="Vehiculo">Vehículo</option>
            <option value="Usuario">Usuario</option>
            <option value="Respaldo">Respaldo</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="bit-accion" className="field__label">
            Buscar acción
          </label>
          <input
            id="bit-accion"
            type="search"
            className="input"
            placeholder="ej. ANULACION_PAGO"
            value={accion}
            onChange={(e) => setAccion(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="panel">
        {loading ? (
          <div className="skeleton-stack" aria-busy="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Sin eventos coincidentes</div>
            <p className="empty-state__desc">
              Ajusta las fechas o el filtro de entidad para consultar otros registros históricos.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table data-table--responsive">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Detalle</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Fecha y hora" className="mono">
                      {formatDateTimePE(item.fechaHora)}
                    </td>
                    <td data-label="Usuario">
                      {item.usuario ? `${item.usuario.nombreCompleto} (${item.usuario.username})` : 'Sistema'}
                    </td>
                    <td data-label="Acción" className="mono">
                      {item.accion}
                    </td>
                    <td data-label="Entidad">
                      {item.entidad}
                      {item.entidadId ? ` #${item.entidadId}` : ''}
                    </td>
                    <td data-label="Detalle" style={{ maxWidth: '380px', wordBreak: 'break-word' }}>
                      <span className="text-muted">
                        {formatDetalleBitacora(item.detalle, item.detalleTexto)}
                      </span>
                    </td>
                    <td data-label="IP" className="mono">
                      {item.ip || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
