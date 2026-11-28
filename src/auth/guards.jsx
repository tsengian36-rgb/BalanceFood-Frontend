import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import { Loading } from "../components/ui.jsx";
import Forbidden from "../pages/Forbidden.jsx";

// Ruta protegida: exige sesión y, opcionalmente, uno de los roles indicados.
// Ocultar la ruta es solo UX: la API vuelve a verificar el permiso y responde 403.
export function RequireAuth({ roles, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return <Loading label="Verificando tu sesión…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Forbidden />;
  return children;
}

// Muestra su contenido solo a los roles indicados (botones, enlaces del menú, etc.).
export function RoleGate({ roles, children, fallback = null }) {
  const { user } = useAuth();
  return user && roles.includes(user.role) ? children : fallback;
}

// Página de inicio según el rol.
export function homePathFor(user) {
  if (!user) return "/explorar";
  if (user.role === "merchant" || user.role === "admin") return "/mis-locales";
  return "/panel";
}
