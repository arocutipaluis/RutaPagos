import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Calculator,
  Car,
  CreditCard,
  DatabaseBackup,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof CreditCard;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/pagos', label: 'Registrar pago', icon: CreditCard },
  { to: '/contratos', label: 'Contratos', icon: FileSpreadsheet },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/vehiculos', label: 'Vehículos', icon: Car },
  { to: '/cierre-caja', label: 'Cierre de caja', icon: Calculator },
  { to: '/reportes', label: 'Reportes', icon: BarChart3, adminOnly: true },
  { to: '/usuarios', label: 'Usuarios', icon: ShieldCheck, adminOnly: true },
  { to: '/bitacora', label: 'Bitácora', icon: History, adminOnly: true },
  { to: '/respaldos', label: 'Respaldos', icon: DatabaseBackup, adminOnly: true }
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <NavLink to="/pagos" className="brand" aria-label="RutaPagos inicio">
            <span className="brand__mark" aria-hidden="true">
              <CreditCard size={17} />
            </span>
            <span className="brand__text">
              <span className="brand__name">RutaPagos</span>
              <span className="brand__sub">Ruta Sur Alquiler de Autos</span>
            </span>
          </NavLink>

          <div className="topbar__actions">
            {user && (
              <div className="user-meta">
                <span className="user-meta__name">{user.nombreCompleto}</span>
                <span className="user-meta__role">
                  {user.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Operador'}
                </span>
              </div>
            )}
            <button
              type="button"
              className="btn btn--topbar"
              onClick={handleLogout}
              aria-label="Cerrar sesión"
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Salir</span>
            </button>
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        <nav className="nav-desktop-bar" aria-label="Navegación principal">
          <div className="nav-desktop">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>

        {mobileOpen && (
          <nav className="nav-mobile" aria-label="Navegación móvil">
            {user && (
              <div style={{ paddingBottom: 'var(--space-xs)', borderBottom: '1px solid var(--color-graphite-2)' }}>
                <div className="user-meta__name">{user.nombreCompleto}</div>
                <div className="user-meta__role">
                  {user.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Operador'} ({user.username})
                </div>
              </div>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <main className="main-content">{children}</main>
    </div>
  );
}
