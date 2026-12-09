import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { ROLE_LABELS } from "../lib/format.js";
import { DEMO_MODE, resetDemo } from "../demo/demoMode.js";

// Menú lateral: cada entrada declara qué roles la ven (null = todos, incluido visitante).
const NAV = [
  { to: "/panel", label: "Mi panel", icon: "◎", roles: ["student"] },
  { to: "/recomendador", label: "¿Qué como hoy?", icon: "✦", roles: ["student"] },
  { to: "/gastos", label: "Mis gastos", icon: "≡", roles: ["student", "merchant", "admin"] },
  { to: "/explorar", label: "Explorar locales", icon: "⌕", roles: null },
  { to: "/mis-locales", label: "Mis locales", icon: "⌂", roles: ["merchant"] },
  { to: "/mis-locales", label: "Gestionar locales", icon: "⌂", roles: ["admin"] },
  { to: "/admin/campus", label: "Campus", icon: "◇", roles: ["admin"] },
  { to: "/admin/usuarios", label: "Usuarios y roles", icon: "☺", roles: ["admin"] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const items = NAV.filter((item) => item.roles === null || (user && item.roles.includes(user.role)));

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-top">
          <NavLink to="/" className="logo" onClick={() => setOpen(false)}>
            <img className="logo-mark" src={`${import.meta.env.BASE_URL}logo.png`} alt="" width="40" height="40" />
            <span>
              BalanceFood
              <small>Tu beca, bien repartida</small>
            </span>
          </NavLink>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="main-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Cerrar" : "Menú"}
          </button>
        </div>

        <nav id="main-nav" aria-label="Navegación principal">
          {items.map((item) => (
            <NavLink key={item.label} to={item.to} className="nav-link" onClick={() => setOpen(false)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          {user ? (
            <>
              <div>
                <strong>{user.name}</strong>
                <span className={`role-badge role-${user.role}`}>{ROLE_LABELS[user.role]}</span>
              </div>
              <button type="button" className="btn btn-ghost-dark btn-sm" onClick={handleLogout}>
                Cerrar sesión
              </button>
            </>
          ) : (
            <div className="auth-links">
              <NavLink to="/login" className="btn btn-accent btn-sm" onClick={() => setOpen(false)}>
                Ingresar
              </NavLink>
              <NavLink to="/registro" className="btn btn-ghost-dark btn-sm" onClick={() => setOpen(false)}>
                Crear cuenta
              </NavLink>
            </div>
          )}
        </div>
      </aside>

      <main className="content" id="contenido">
        {DEMO_MODE && (
          <div className="demo-banner" role="note">
            <span>
              <strong>Modo demo</strong> · funciona sin servidor: los datos de ejemplo se guardan en este navegador.
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetDemo}>
              Reiniciar demo
            </button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
