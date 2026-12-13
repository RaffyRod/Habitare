import { Navigate, Route, Routes } from "react-router-dom";
import { PageAccessRoute } from "./components/PageAccessRoute";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { LocaleProvider } from "./context/LocaleContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { AppShell } from "./layouts/AppShell";
import { AccionesPage } from "./pages/AccionesPage";
import { ConfiguracionPage } from "./pages/ConfiguracionPage";
import { DashboardPage } from "./pages/DashboardPage";
import { GananciasPage } from "./pages/GananciasPage";
import { HistorialPage } from "./pages/HistorialPage";
import { ExpedientePage } from "./pages/ExpedientePage";
import { InquilinosPage } from "./pages/InquilinosPage";
import { LoginPage } from "./pages/LoginPage";
import { MantenimientosPage } from "./pages/MantenimientosPage";
import { ContratosPage } from "./pages/ContratosPage";
import { MoraPage } from "./pages/MoraPage";
import { NotificacionesPage } from "./pages/NotificacionesPage";
import { PagosPage } from "./pages/PagosPage";
import { PerfilPage } from "./pages/PerfilPage";
import { PersonalPage } from "./pages/PersonalPage";
import { ReciboPage } from "./pages/ReciboPage";
import { SetupPage } from "./pages/SetupPage";
import { UsuariosPage } from "./pages/UsuariosPage";

export default function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/perfil" element={<PerfilPage />} />
                  <Route path="/personal" element={<PersonalPage />} />
                  <Route path="/setup" element={<SetupPage />} />
                  <Route element={<PageAccessRoute />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/inquilinos" element={<InquilinosPage />} />
                    <Route
                      path="/inquilinos/:tenantId/expediente"
                      element={<ExpedientePage />}
                    />
                    <Route path="/contratos" element={<ContratosPage />} />
                    <Route path="/recibo" element={<ReciboPage />} />
                    <Route
                      path="/notificaciones"
                      element={<NotificacionesPage />}
                    />
                    <Route path="/notificaciones/mora" element={<MoraPage />} />
                    <Route
                      path="/mora"
                      element={<Navigate to="/notificaciones/mora" replace />}
                    />
                    <Route path="/historial" element={<HistorialPage />} />
                    <Route
                      path="/mantenimientos"
                      element={<MantenimientosPage />}
                    />
                    <Route path="/pagos" element={<PagosPage />} />
                    <Route path="/ganancias" element={<GananciasPage />} />
                    <Route path="/acciones" element={<AccionesPage />} />
                    <Route path="/usuarios" element={<UsuariosPage />} />
                    <Route
                      path="/configuracion"
                      element={<ConfiguracionPage />}
                    />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
