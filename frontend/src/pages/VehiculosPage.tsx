import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Car, CheckCircle2, Pencil, Plus, Wrench, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import type { Vehiculo } from '../types/models';
import { formatSoles } from '../utils/format';

export function VehiculosPage() {
  const { isAdmin } = useAuth();
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [estadoFiltro, setEstadoFiltro] = useState('TODOS');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Alta rápida de vehículo (solo Administrador)
  const [placa, setPlaca] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [anio, setAnio] = useState('2024');
  const [color, setColor] = useState('');
  const [tarifaDiaria, setTarifaDiaria] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal edición de tarifa y datos de vehículo (AUD-08)
  const [editVeh, setEditVeh] = useState<Vehiculo | null>(null);
  const [editTarifa, setEditTarifa] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editEstado, setEditEstado] = useState<Vehiculo['estado']>('DISPONIBLE');
  const [savingEdit, setSavingEdit] = useState(false);

  const abrirEdicionVeh = (v: Vehiculo) => {
    setEditVeh(v);
    setEditTarifa(String(v.tarifaDiaria));
    setEditColor(v.color || '');
    setEditEstado(v.estado);
  };

  const handleGuardarEdicionVeh = async (e: FormEvent) => {
    e.preventDefault();
    if (!editVeh) return;
    setError(null);
    setSavingEdit(true);
    try {
      const res = await api.vehiculos.actualizar(editVeh.id, {
        tarifaDiaria: Number(editTarifa),
        color: editColor.trim() || null,
        estado: editEstado
      });
      setNotice(
        `Vehículo ${res.data.placa} actualizado (tarifa ${formatSoles(res.data.tarifaDiaria)}/día, ${res.data.estado}).`
      );
      setEditVeh(null);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el vehículo.');
    } finally {
      setSavingEdit(false);
    }
  };

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.vehiculos.listar({
        estado: estadoFiltro !== 'TODOS' ? estadoFiltro : undefined,
        search: search.trim() || undefined
      });
      setVehiculos(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la flota de vehículos.');
    } finally {
      setLoading(false);
    }
  }, [estadoFiltro, search]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleCrear = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await api.vehiculos.crear({
        placa: placa.trim().toUpperCase(),
        marca: marca.trim(),
        modelo: modelo.trim(),
        anio: Number(anio),
        color: color.trim() || null,
        tarifaDiaria: Number(tarifaDiaria),
        estado: 'DISPONIBLE'
      });
      setNotice(`Vehículo ${res.data.placa} agregado a la flota.`);
      setPlaca('');
      setMarca('');
      setModelo('');
      setColor('');
      setTarifaDiaria('');
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el vehículo.');
    } finally {
      setSaving(false);
    }
  };

  const handleCambiarEstado = async (v: Vehiculo, estado: Vehiculo['estado']) => {
    setError(null);
    try {
      await api.vehiculos.actualizar(v.id, { estado });
      setNotice(`Estado de ${v.placa} actualizado a ${estado}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el estado del vehículo.');
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Vehículos y tarifas</h1>
          <p className="page-header__desc">
            Consulta placa, modelo, tarifa diaria y disponibilidad de la flota para armar contratos.
          </p>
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

      <div className="toolbar">
        <div className="field">
          <label htmlFor="veh-search" className="field__label">
            Buscar placa, marca o modelo
          </label>
          <input
            id="veh-search"
            type="search"
            className="input"
            placeholder="ej. Yaris o Z3R-901"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="veh-estado" className="field__label">
            Estado
          </label>
          <select
            id="veh-estado"
            className="select"
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value)}
          >
            <option value="TODOS">Todos</option>
            <option value="DISPONIBLE">Disponible</option>
            <option value="ALQUILADO">Alquilado</option>
            <option value="MANTENIMIENTO">Mantenimiento</option>
          </select>
        </div>
      </div>

      <section className="panel">
        {loading ? (
          <div className="skeleton-stack" aria-busy="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : vehiculos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Sin vehículos coincidentes</div>
            <p className="empty-state__desc">Ajusta el filtro de estado o búsqueda para ver toda la flota.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table data-table--responsive">
              <thead>
                <tr>
                  <th>Placa</th>
                  <th>Marca y modelo</th>
                  <th className="num">Año</th>
                  <th>Color</th>
                  <th className="num">Tarifa diaria</th>
                  <th>Estado</th>
                  {isAdmin && <th>Gestión</th>}
                </tr>
              </thead>
              <tbody>
                {vehiculos.map((v) => (
                  <tr key={v.id}>
                    <td data-label="Placa" className="mono" style={{ fontWeight: 600 }}>
                      {v.placa}
                    </td>
                    <td data-label="Vehículo">
                      {v.marca} {v.modelo}
                    </td>
                    <td data-label="Año" className="num">
                      {v.anio}
                    </td>
                    <td data-label="Color">{v.color || '—'}</td>
                    <td data-label="Tarifa diaria" className="num">
                      {formatSoles(v.tarifaDiaria)}
                    </td>
                    <td data-label="Estado">
                      {v.estado === 'DISPONIBLE' && (
                        <span className="status status--ok">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>Disponible</span>
                        </span>
                      )}
                      {v.estado === 'ALQUILADO' && (
                        <span className="status status--accent">
                          <Car size={14} aria-hidden="true" />
                          <span>Alquilado</span>
                        </span>
                      )}
                      {v.estado === 'MANTENIMIENTO' && (
                        <span className="status status--warn">
                          <Wrench size={14} aria-hidden="true" />
                          <span>Mantenimiento</span>
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td data-label="Gestión">
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => abrirEdicionVeh(v)}
                          >
                            <Pencil size={14} aria-hidden="true" />
                            <span>Editar</span>
                          </button>
                          {v.estado !== 'DISPONIBLE' && (
                            <button
                              type="button"
                              className="btn btn--sm btn--ghost"
                              onClick={() => void handleCambiarEstado(v, 'DISPONIBLE')}
                            >
                              Disponible
                            </button>
                          )}
                          {v.estado !== 'MANTENIMIENTO' && (
                            <button
                              type="button"
                              className="btn btn--sm btn--ghost"
                              onClick={() => void handleCambiarEstado(v, 'MANTENIMIENTO')}
                            >
                              Mantenimiento
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="panel" aria-labelledby="nuevo-veh-title">
          <h2 id="nuevo-veh-title" className="panel__title">
            Agregar vehículo a la flota
          </h2>
          <form onSubmit={handleCrear}>
            <div className="form-grid--3">
              <div className="field">
                <label htmlFor="v-placa" className="field__label">
                  Placa <span className="field__req">*</span>
                </label>
                <input
                  id="v-placa"
                  type="text"
                  className="input input--mono"
                  placeholder="V9C-302"
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="v-marca" className="field__label">
                  Marca <span className="field__req">*</span>
                </label>
                <input
                  id="v-marca"
                  type="text"
                  className="input"
                  placeholder="Toyota"
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="v-modelo" className="field__label">
                  Modelo <span className="field__req">*</span>
                </label>
                <input
                  id="v-modelo"
                  type="text"
                  className="input"
                  placeholder="Corolla"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="v-anio" className="field__label">
                  Año <span className="field__req">*</span>
                </label>
                <input
                  id="v-anio"
                  type="number"
                  className="input input--mono"
                  value={anio}
                  onChange={(e) => setAnio(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="v-color" className="field__label">
                  Color
                </label>
                <input
                  id="v-color"
                  type="text"
                  className="input"
                  placeholder="Blanco"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="v-tarifa" className="field__label">
                  Tarifa diaria (S/) <span className="field__req">*</span>
                </label>
                <input
                  id="v-tarifa"
                  type="number"
                  step="0.01"
                  min="1"
                  className="input input--mono"
                  placeholder="140.00"
                  value={tarifaDiaria}
                  onChange={(e) => setTarifaDiaria(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="btn-row" style={{ marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <Plus size={16} aria-hidden="true" />
                <span>{saving ? 'Guardando…' : 'Registrar vehículo'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {editVeh && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-veh-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="edit-veh-title">Editar vehículo {editVeh.placa}</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar"
                onClick={() => setEditVeh(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleGuardarEdicionVeh}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="ed-veh-tarifa" className="field__label">
                    Tarifa diaria (S/) <span className="field__req">*</span>
                  </label>
                  <input
                    id="ed-veh-tarifa"
                    type="number"
                    step="0.01"
                    min="1"
                    className="input input--mono"
                    value={editTarifa}
                    onChange={(e) => setEditTarifa(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ed-veh-estado" className="field__label">
                    Estado
                  </label>
                  <select
                    id="ed-veh-estado"
                    className="select"
                    value={editEstado}
                    onChange={(e) => setEditEstado(e.target.value as Vehiculo['estado'])}
                  >
                    <option value="DISPONIBLE">Disponible</option>
                    <option value="ALQUILADO">Alquilado</option>
                    <option value="MANTENIMIENTO">Mantenimiento</option>
                  </select>
                </div>
                <div className="field form-span-full">
                  <label htmlFor="ed-veh-color" className="field__label">
                    Color
                  </label>
                  <input
                    id="ed-veh-color"
                    type="text"
                    className="input"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                  />
                </div>
              </div>
              <div className="btn-row" style={{ marginTop: 'var(--space-md)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setEditVeh(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn--primary" disabled={savingEdit}>
                  <span>{savingEdit ? 'Guardando…' : 'Guardar cambios'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
