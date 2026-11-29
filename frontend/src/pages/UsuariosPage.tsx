import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Unlock, UserPlus } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { RolUsuario, Usuario } from '../types/models';

export function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<RolUsuario>('OPERADOR');
  const [saving, setSaving] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.usuarios.listar();
      setUsuarios(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la lista de usuarios.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleCrear = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await api.usuarios.crear({
        username: username.trim(),
        nombreCompleto: nombreCompleto.trim(),
        password,
        rol
      });
      setNotice(`Usuario "${res.data.username}" creado con rol ${res.data.rol}.`);
      setUsername('');
      setNombreCompleto('');
      setPassword('');
      setRol('OPERADOR');
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const handleActualizar = async (
    u: Usuario,
    payload: { activo?: boolean; rol?: RolUsuario; desbloquear?: boolean },
    mensaje: string
  ) => {
    setError(null);
    setNotice(null);
    try {
      await api.usuarios.actualizar(u.id, payload);
      setNotice(mensaje);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar el usuario.');
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Usuarios y roles</h1>
          <p className="page-header__desc">
            Crea cuentas de Operador o Administrador, asigna permisos, desactiva accesos al instante y desbloquea cuentas.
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

      <div className="grid-workbench">
        <section className="panel" aria-labelledby="usuarios-list-title">
          <h2 id="usuarios-list-title" className="panel__title">
            Cuentas registradas ({usuarios.length})
          </h2>

          {loading ? (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" />
              <div className="skeleton-line" />
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table data-table--responsive">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Nombre completo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.map((u) => (
                    <tr key={u.id}>
                      <td data-label="Usuario" className="mono">
                        {u.username}
                      </td>
                      <td data-label="Nombre">{u.nombreCompleto}</td>
                      <td data-label="Rol">
                        {u.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Operador'}
                      </td>
                      <td data-label="Estado">
                        {u.bloqueado ? (
                          <span className="status status--error">
                            <Lock size={14} aria-hidden="true" />
                            <span>Bloqueado ({u.intentosFallidos} intentos)</span>
                          </span>
                        ) : u.activo ? (
                          <span className="status status--ok">
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Activo</span>
                          </span>
                        ) : (
                          <span className="status status--muted">Desactivado</span>
                        )}
                      </td>
                      <td data-label="Acciones">
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() =>
                              void handleActualizar(
                                u,
                                { activo: !u.activo },
                                u.activo
                                  ? `Usuario ${u.username} desactivado (acceso revocado).`
                                  : `Usuario ${u.username} activado nuevamente.`
                              )
                            }
                          >
                            {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => {
                              const nextRole: RolUsuario =
                                u.rol === 'ADMINISTRADOR' ? 'OPERADOR' : 'ADMINISTRADOR';
                              void handleActualizar(
                                u,
                                { rol: nextRole },
                                `Rol de ${u.username} actualizado a ${nextRole}.`
                              );
                            }}
                          >
                            Hacer {u.rol === 'ADMINISTRADOR' ? 'Operador' : 'Admin'}
                          </button>
                          {u.bloqueado && (
                            <button
                              type="button"
                              className="btn btn--sm btn--primary"
                              onClick={() =>
                                void handleActualizar(
                                  u,
                                  { desbloquear: true },
                                  `Cuenta de ${u.username} desbloqueada.`
                                )
                              }
                            >
                              <Unlock size={14} aria-hidden="true" />
                              <span>Desbloquear</span>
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

        <section className="panel" aria-labelledby="nuevo-usuario-title">
          <h2 id="nuevo-usuario-title" className="panel__title">
            Crear nuevo usuario
          </h2>
          <form onSubmit={handleCrear}>
            <div className="form-grid">
              <div className="field form-span-full">
                <label htmlFor="usr-username" className="field__label">
                  Nombre de usuario <span className="field__req">*</span>
                </label>
                <input
                  id="usr-username"
                  type="text"
                  className="input input--mono"
                  placeholder="ej. operador2"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="field form-span-full">
                <label htmlFor="usr-nombre" className="field__label">
                  Nombre completo <span className="field__req">*</span>
                </label>
                <input
                  id="usr-nombre"
                  type="text"
                  className="input"
                  placeholder="ej. Luis Fernando Gómez"
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="usr-pass" className="field__label">
                  Contraseña inicial <span className="field__req">*</span>
                </label>
                <input
                  id="usr-pass"
                  type="password"
                  className="input"
                  placeholder="Mínimo 8 caracteres"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="usr-rol" className="field__label">
                  Rol asignado <span className="field__req">*</span>
                </label>
                <select
                  id="usr-rol"
                  className="select"
                  value={rol}
                  onChange={(e) => setRol(e.target.value as RolUsuario)}
                >
                  <option value="OPERADOR">Operador (atención)</option>
                  <option value="ADMINISTRADOR">Administrador (propietario)</option>
                </select>
              </div>
            </div>

            <div className="btn-row" style={{ marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <UserPlus size={16} aria-hidden="true" />
                <span>{saving ? 'Creando…' : 'Crear usuario'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
