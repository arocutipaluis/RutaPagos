import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, ShieldAlert, UserPlus, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { Cliente } from '../types/models';

export function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulario RF-05 + RNF-09 (Ley N.° 29733)
  const [tipoDocumento, setTipoDocumento] = useState<'DNI' | 'RUC'>('DNI');
  const [nroDocumento, setNroDocumento] = useState('');
  const [nombresCompletos, setNombresCompletos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [licenciaConducir, setLicenciaConducir] = useState('');
  const [correo, setCorreo] = useState('');
  const [consentimientoDatos, setConsentimientoDatos] = useState(false);

  const [duplicadoEncontrado, setDuplicadoEncontrado] = useState<Cliente | null>(null);
  const [confirmarDuplicado, setConfirmarDuplicado] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modal edición de cliente (AUD-08)
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [editTipoDoc, setEditTipoDoc] = useState<'DNI' | 'RUC'>('DNI');
  const [editNroDoc, setEditNroDoc] = useState('');
  const [editNombres, setEditNombres] = useState('');
  const [editTelefono, setEditTelefono] = useState('');
  const [editLicencia, setEditLicencia] = useState('');
  const [editCorreo, setEditCorreo] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const abrirEdicion = (c: Cliente) => {
    setEditando(c);
    setEditTipoDoc(c.tipoDocumento);
    setEditNroDoc(c.nroDocumento);
    setEditNombres(c.nombresCompletos);
    setEditTelefono(c.telefono);
    setEditLicencia(c.licenciaConducir);
    setEditCorreo(c.correo || '');
    setEditError(null);
  };

  const handleGuardarEdicion = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      const res = await api.clientes.actualizar(editando.id, {
        tipoDocumento: editTipoDoc,
        nroDocumento: editNroDoc.trim(),
        nombresCompletos: editNombres.trim(),
        telefono: editTelefono.trim(),
        licenciaConducir: editLicencia.trim(),
        correo: editCorreo.trim() || null
      });
      setNotice(`Datos de ${res.data.nombresCompletos} actualizados correctamente.`);
      setEditando(null);
      await cargar();
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'No se pudo actualizar el cliente.');
    } finally {
      setSavingEdit(false);
    }
  };

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.clientes.listar(search.trim() || undefined);
      setClientes(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la lista de clientes.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Verificación en vivo de DNI/RUC duplicado (RF-05)
  useEffect(() => {
    const clean = nroDocumento.trim();
    if (clean.length < 8) {
      setDuplicadoEncontrado(null);
      setConfirmarDuplicado(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.clientes.verificarDocumento(clean);
        setDuplicadoEncontrado(res.data.existe ? res.data.clientes[0] : null);
      } catch {
        setDuplicadoEncontrado(null);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [nroDocumento]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!consentimientoDatos) {
      setError('Marca la casilla de consentimiento de datos personales conforme a la Ley N.° 29733.');
      return;
    }

    if (duplicadoEncontrado && !confirmarDuplicado) {
      setError(
        `El documento ${nroDocumento} ya pertenece a ${duplicadoEncontrado.nombresCompletos}. Verifica o confirma explícitamente antes de crear un duplicado.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await api.clientes.crear({
        tipoDocumento,
        nroDocumento: nroDocumento.trim(),
        nombresCompletos: nombresCompletos.trim(),
        telefono: telefono.trim(),
        licenciaConducir: licenciaConducir.trim(),
        correo: correo.trim() || undefined,
        consentimientoDatos,
        confirmarDuplicado
      });
      setNotice(`Cliente ${res.data.nombresCompletos} registrado correctamente.`);
      setNroDocumento('');
      setNombresCompletos('');
      setTelefono('');
      setLicenciaConducir('');
      setCorreo('');
      setConsentimientoDatos(false);
      setDuplicadoEncontrado(null);
      setConfirmarDuplicado(false);
      await cargar();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.code === 'DUPLICATE_DOCUMENT') {
          const det = err.details as { clienteExistente?: Cliente } | undefined;
          if (det?.clienteExistente) setDuplicadoEncontrado(det.clienteExistente);
        }
      } else {
        setError('No se pudo registrar el cliente.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div className="page-header__copy">
          <h1 className="page-header__title">Clientes</h1>
          <p className="page-header__desc">
            Registra y consulta clientes con verificación de DNI/RUC duplicado y consentimiento Ley N.° 29733.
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
        <section className="panel" aria-labelledby="lista-clientes-title">
          <h2 id="lista-clientes-title" className="panel__title">
            Directorio de clientes ({clientes.length})
          </h2>

          <div className="field" style={{ marginBottom: 'var(--space-md)' }}>
            <label htmlFor="cli-search" className="field__label">
              Buscar por DNI, RUC, nombre o licencia
            </label>
            <input
              id="cli-search"
              type="search"
              className="input"
              placeholder="ej. 44821903 o Flores"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" />
              <div className="skeleton-line" />
            </div>
          ) : clientes.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__title">Sin clientes coincidentes</div>
              <p className="empty-state__desc">
                Registra un cliente en el panel derecho o ajusta el término de búsqueda.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table data-table--responsive">
                <thead>
                  <tr>
                    <th>Documento</th>
                    <th>Cliente</th>
                    <th>Contacto y licencia</th>
                    <th className="num">Contratos</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {clientes.map((c) => (
                    <tr key={c.id}>
                      <td data-label="Documento" className="mono nowrap">
                        {c.tipoDocumento} {c.nroDocumento}
                      </td>
                      <td data-label="Cliente">
                        <div>{c.nombresCompletos}</div>
                        {c.correo && <div className="text-muted">{c.correo}</div>}
                      </td>
                      <td data-label="Contacto y licencia" className="mono">
                        <div>{c.telefono}</div>
                        <div className="text-muted">Lic. {c.licenciaConducir}</div>
                      </td>
                      <td data-label="Contratos" className="num">
                        {c._count?.contratos ?? 0}
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          onClick={() => abrirEdicion(c)}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="nuevo-cliente-title">
          <h2 id="nuevo-cliente-title" className="panel__title">
            Registrar nuevo cliente
          </h2>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cli-tipo" className="field__label">
                  Tipo de documento <span className="field__req">*</span>
                </label>
                <select
                  id="cli-tipo"
                  className="select"
                  value={tipoDocumento}
                  onChange={(e) => setTipoDocumento(e.target.value as 'DNI' | 'RUC')}
                >
                  <option value="DNI">DNI (8 dígitos)</option>
                  <option value="RUC">RUC (11 dígitos)</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="cli-nro" className="field__label">
                  N.° de documento <span className="field__req">*</span>
                </label>
                <input
                  id="cli-nro"
                  type="text"
                  inputMode="numeric"
                  className="input input--mono"
                  placeholder={tipoDocumento === 'DNI' ? '44821903' : '20604589123'}
                  maxLength={tipoDocumento === 'DNI' ? 8 : 11}
                  value={nroDocumento}
                  onChange={(e) => setNroDocumento(e.target.value.replace(/\D/g, ''))}
                  aria-invalid={Boolean(duplicadoEncontrado)}
                  required
                />
              </div>

              {duplicadoEncontrado && (
                <div className="form-span-full">
                  <div className="alert alert--warn" role="alert">
                    <ShieldAlert size={18} aria-hidden="true" />
                    <div>
                      <strong>Documento ya registrado:</strong> {duplicadoEncontrado.tipoDocumento}{' '}
                      {duplicadoEncontrado.nroDocumento} figura a nombre de{' '}
                      <strong>{duplicadoEncontrado.nombresCompletos}</strong> (Tel.{' '}
                      {duplicadoEncontrado.telefono}). No se creará un duplicado sin confirmación explícita.
                    </div>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={confirmarDuplicado}
                      onChange={(e) => setConfirmarDuplicado(e.target.checked)}
                    />
                    <span>Confirmo explícitamente que deseo crear un registro adicional con este documento.</span>
                  </label>
                </div>
              )}

              <div className="field form-span-full">
                <label htmlFor="cli-nombres" className="field__label">
                  Nombres completos o razón social <span className="field__req">*</span>
                </label>
                <input
                  id="cli-nombres"
                  type="text"
                  className="input"
                  placeholder="ej. Rosa María Quispe Huamán"
                  value={nombresCompletos}
                  onChange={(e) => setNombresCompletos(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="cli-tel" className="field__label">
                  Teléfono <span className="field__req">*</span>
                </label>
                <input
                  id="cli-tel"
                  type="tel"
                  className="input input--mono"
                  placeholder="953000111"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="cli-lic" className="field__label">
                  Licencia de conducir <span className="field__req">*</span>
                </label>
                <input
                  id="cli-lic"
                  type="text"
                  className="input input--mono"
                  placeholder="Q44821903"
                  value={licenciaConducir}
                  onChange={(e) => setLicenciaConducir(e.target.value)}
                  required
                />
              </div>

              <div className="field form-span-full">
                <label htmlFor="cli-correo" className="field__label">
                  Correo electrónico (opcional)
                </label>
                <input
                  id="cli-correo"
                  type="email"
                  className="input"
                  placeholder="cliente@example.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </div>

              {/* Aviso y consentimiento obligatorio Ley N.° 29733 (RNF-09) */}
              <div className="form-span-full">
                <div className="alert alert--info" style={{ marginBottom: 'var(--space-xs)' }}>
                  <ShieldAlert size={18} aria-hidden="true" />
                  <span>
                    <strong>Protección de Datos Personales (Ley N.° 29733):</strong> Los datos de identidad y
                    licencia son usados únicamente para formalizar contratos de alquiler, constancias de pago y
                    control interno de Ruta Sur Alquiler de Autos.
                  </span>
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={consentimientoDatos}
                    onChange={(e) => setConsentimientoDatos(e.target.checked)}
                    required
                  />
                  <span>
                    El titular otorga su consentimiento informado para el tratamiento confidencial de sus datos
                    personales (Ley N.° 29733). <span className="field__req">*</span>
                  </span>
                </label>
              </div>
            </div>

            <div className="btn-row" style={{ marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                <UserPlus size={16} aria-hidden="true" />
                <span>{saving ? 'Guardando…' : 'Registrar cliente'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Modal edición de cliente (AUD-08) */}
      {editando && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-cli-title">
          <div className="modal-box">
            <div className="modal-box__header">
              <h2 id="edit-cli-title">Editar cliente</h2>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                aria-label="Cerrar"
                onClick={() => setEditando(null)}
              >
                <X size={16} />
              </button>
            </div>
            {editError && (
              <div className="alert alert--error" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{editError}</span>
              </div>
            )}
            <form onSubmit={handleGuardarEdicion}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="ed-cli-tipo" className="field__label">
                    Tipo documento
                  </label>
                  <select
                    id="ed-cli-tipo"
                    className="select"
                    value={editTipoDoc}
                    onChange={(e) => setEditTipoDoc(e.target.value as 'DNI' | 'RUC')}
                  >
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ed-cli-nro" className="field__label">
                    N.° documento
                  </label>
                  <input
                    id="ed-cli-nro"
                    type="text"
                    className="input input--mono"
                    maxLength={editTipoDoc === 'DNI' ? 8 : 11}
                    value={editNroDoc}
                    onChange={(e) => setEditNroDoc(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>
                <div className="field form-span-full">
                  <label htmlFor="ed-cli-nom" className="field__label">
                    Nombres completos o razón social
                  </label>
                  <input
                    id="ed-cli-nom"
                    type="text"
                    className="input"
                    value={editNombres}
                    onChange={(e) => setEditNombres(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ed-cli-tel" className="field__label">
                    Teléfono
                  </label>
                  <input
                    id="ed-cli-tel"
                    type="tel"
                    className="input input--mono"
                    value={editTelefono}
                    onChange={(e) => setEditTelefono(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ed-cli-lic" className="field__label">
                    Licencia
                  </label>
                  <input
                    id="ed-cli-lic"
                    type="text"
                    className="input input--mono"
                    value={editLicencia}
                    onChange={(e) => setEditLicencia(e.target.value)}
                    required
                  />
                </div>
                <div className="field form-span-full">
                  <label htmlFor="ed-cli-mail" className="field__label">
                    Correo electrónico
                  </label>
                  <input
                    id="ed-cli-mail"
                    type="email"
                    className="input"
                    value={editCorreo}
                    onChange={(e) => setEditCorreo(e.target.value)}
                  />
                </div>
              </div>
              <div className="btn-row" style={{ marginTop: 'var(--space-md)', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setEditando(null)}>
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
