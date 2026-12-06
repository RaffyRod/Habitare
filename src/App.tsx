import { Navigate, Route, Routes } from "react-router-dom";
import { PageAccessRoute } from "./components/PageAccessRoute";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { AppShell } from "./layouts/AppShell";
import { ConfiguracionPage } from "./pages/ConfiguracionPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HistorialPage } from "./pages/HistorialPage";
import { InquilinosPage } from "./pages/InquilinosPage";
import { LoginPage } from "./pages/LoginPage";
import { MantenimientosPage } from "./pages/MantenimientosPage";
import { PagosPage } from "./pages/PagosPage";
import { PerfilPage } from "./pages/PerfilPage";
import { ReciboPage } from "./pages/ReciboPage";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/perfil" element={<PerfilPage />} />
                <Route element={<PageAccessRoute />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/inquilinos" element={<InquilinosPage />} />
                  <Route path="/recibo" element={<ReciboPage />} />
                  <Route path="/historial" element={<HistorialPage />} />
                  <Route path="/mantenimientos" element={<MantenimientosPage />} />
                  <Route path="/pagos" element={<PagosPage />} />
                  <Route path="/configuracion" element={<ConfiguracionPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
