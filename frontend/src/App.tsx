import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { BitacoraPage } from './pages/BitacoraPage';
import { CierreCajaPage } from './pages/CierreCajaPage';
import { ClientesPage } from './pages/ClientesPage';
import { ContratosPage } from './pages/ContratosPage';
import { LoginPage } from './pages/LoginPage';
import { RegistrarPagoPage } from './pages/RegistrarPagoPage';
import { ReportesPage } from './pages/ReportesPage';
import { RespaldosPage } from './pages/RespaldosPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { VehiculosPage } from './pages/VehiculosPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/pagos"
            element={
              <ProtectedRoute>
                <Layout>
                  <RegistrarPagoPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contratos"
            element={
              <ProtectedRoute>
                <Layout>
                  <ContratosPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/clientes"
            element={
              <ProtectedRoute>
                <Layout>
                  <ClientesPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vehiculos"
            element={
              <ProtectedRoute>
                <Layout>
                  <VehiculosPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/cierre-caja"
            element={
              <ProtectedRoute>
                <Layout>
                  <CierreCajaPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reportes"
            element={
              <ProtectedRoute adminOnly>
                <Layout>
                  <ReportesPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/usuarios"
            element={
              <ProtectedRoute adminOnly>
                <Layout>
                  <UsuariosPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/bitacora"
            element={
              <ProtectedRoute adminOnly>
                <Layout>
                  <BitacoraPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/respaldos"
            element={
              <ProtectedRoute adminOnly>
                <Layout>
                  <RespaldosPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/pagos" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
