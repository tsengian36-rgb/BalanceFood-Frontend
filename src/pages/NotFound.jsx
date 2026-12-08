import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="center-card">
      <div className="big-icon" aria-hidden="true">🍽️</div>
      <h1>Página no encontrada</h1>
      <p className="muted">La dirección que buscas no existe o fue movida.</p>
      <Link className="btn btn-primary" to="/">
        Ir al inicio
      </Link>
    </section>
  );
}
