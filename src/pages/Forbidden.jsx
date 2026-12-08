import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { homePathFor } from "../auth/guards.jsx";
import { ROLE_LABELS } from "../lib/format.js";

export default function Forbidden() {
  const { user } = useAuth();
  return (
    <section className="center-card">
      <div className="big-icon" aria-hidden="true">⛔</div>
      <h1>Acceso denegado</h1>
      <p className="muted">
        Esta sección no está disponible para tu rol{user ? ` (${ROLE_LABELS[user.role]})` : ""}.
      </p>
      <Link className="btn btn-primary" to={homePathFor(user)}>
        Volver al inicio
      </Link>
    </section>
  );
}
