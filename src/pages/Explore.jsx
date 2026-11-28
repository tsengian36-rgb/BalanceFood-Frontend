import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { campusesApi, restaurantsApi } from "../api/endpoints.js";
import { EmptyState, ErrorState, Loading, Money, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";

// Catálogo público: cualquiera puede ver locales y precios sin iniciar sesión.
export default function Explore() {
  const [campusId, setCampusId] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const campuses = useAsync(() => campusesApi.list(), []);
  const restaurants = useAsync(
    () => restaurantsApi.list({ campus_id: campusId, q: debouncedQuery }),
    [campusId, debouncedQuery]
  );

  return (
    <section>
      <PageHeader title="Explorar locales" subtitle="Precios reales de la carta de cada local, por campus." />

      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filtrar por campus">
          <button type="button" className={`chip ${campusId === "" ? "active" : ""}`} onClick={() => setCampusId("")}>
            Todos
          </button>
          {(campuses.data || []).map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip ${String(campusId) === String(c.id) ? "active" : ""}`}
              onClick={() => setCampusId(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search"
          placeholder="Buscar local por nombre…"
          aria-label="Buscar local por nombre"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {restaurants.error && <ErrorState error={restaurants.error} onRetry={restaurants.reload} />}
      {restaurants.loading && !restaurants.data && <Loading label="Cargando locales…" />}
      {restaurants.data && restaurants.data.length === 0 && (
        <EmptyState title="No encontramos locales">Prueba con otro campus o con otra búsqueda.</EmptyState>
      )}

      <div className="card-grid" aria-busy={restaurants.loading}>
        {(restaurants.data || []).map((r) => (
          <article key={r.id} className="card restaurant-card">
            <div className="restaurant-card-head">
              <span className="tag">{r.category || "Local"}</span>
              <span className="muted small">{r.campus.name}</span>
            </div>
            <h3>{r.name}</h3>
            {r.description && <p className="muted clamp">{r.description}</p>}
            <div className="restaurant-card-foot">
              <span className="muted small">
                {r.cheapest_price ? (
                  <>
                    Desde <Money value={r.cheapest_price} />
                  </>
                ) : (
                  "Sin carta publicada"
                )}
              </span>
              <Link to={`/locales/${r.id}`} className="btn btn-primary btn-sm">
                Ver carta
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
