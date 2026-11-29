import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, LogIn } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);

  if (user) {
    return <Navigate to="/pagos" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setRemainingAttempts(null);

    if (!username.trim() || !password) {
      setErrorMessage('Ingresa tu usuario y contraseña para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/pagos', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        const details = err.details as { intentosRestantes?: number } | undefined;
        if (typeof details?.intentosRestantes === 'number') {
          setRemainingAttempts(details.intentosRestantes);
        }
      } else {
        setErrorMessage('No se pudo conectar con el servidor. Verifica tu conexión.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-box" aria-labelledby="login-title">
        <header className="login-box__head">
          <h1 id="login-title">RutaPagos</h1>
          <p>Ruta Sur Alquiler de Autos (Moquegua)</p>
        </header>

        <form className="login-box__body" onSubmit={handleSubmit} noValidate>
          {errorMessage && (
            <div className="alert alert--error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <div>{errorMessage}</div>
                {remainingAttempts !== null && remainingAttempts > 0 && (
                  <div>Intentos restantes antes del bloqueo: {remainingAttempts}</div>
                )}
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="login-username" className="field__label">
              Usuario <span className="field__req">*</span>
            </label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              className="input"
              placeholder="ej. recepcion"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-required="true"
              aria-invalid={Boolean(errorMessage)}
              disabled={submitting}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password" className="field__label">
              Contraseña <span className="field__req">*</span>
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="input"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-required="true"
              aria-invalid={Boolean(errorMessage)}
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn btn--primary" disabled={submitting}>
            <LogIn size={16} aria-hidden="true" />
            <span>{submitting ? 'Ingresando…' : 'Ingresar'}</span>
          </button>

          <div className="login-box__footnote">
            <span className="status status--muted">
              <Lock size={14} aria-hidden="true" />
              <span>Tras 5 intentos fallidos la cuenta se bloquea automáticamente.</span>
            </span>
          </div>
        </form>
      </section>
    </main>
  );
}
