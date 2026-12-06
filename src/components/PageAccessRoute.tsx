import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canAccessPath, homePathFor } from "../lib/pageAccess";

/** Blocks routes the user is not allowed to open. */
export function PageAccessRoute() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace />;
  if (!canAccessPath(user, location.pathname)) {
    return <Navigate to={homePathFor(user)} replace />;
  }
  return <Outlet />;
}
