import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { expensesApi, restaurantsApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorState, Loading, Money, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { messageFor } from "../lib/errors.js";
import { clp, todayISO } from "../lib/format.js";

export default function RestaurantDetail() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const { data: restaurant, loading, error, reload } = useAsync(() => restaurantsApi.get(id), [id]);
  const [registering, setRegistering] = useState(null);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  // Agrupa la carta por categoría para leerla como un menú.
  const sections = useMemo(() => {
    const groups = {};
    (restaurant?.menu_items || []).forEach((item) => {
      const key = item.category || "Otros";
      (groups[key] ||= []).push(item);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [restaurant]);

  const registerConsumption = async (item) => {
    setRegistering(item.id);
    try {
      await expensesApi.create({ menu_item_id: item.id, spent_on: todayISO() });
      await refreshUser();
      setNotice({ type: "success", text: `Registramos ${item.name} por ${clp(item.price)} en tus gastos de hoy.` });
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setRegistering(null);
    }
  };

  if (loading && !restaurant) return <Loading label="Cargando carta…" />;
  if (error) {
    return (
      <section>
        <ErrorState error={error} onRetry={reload} />
        <Link to="/explorar">← Volver a los locales</Link>
      </section>
    );
  }

  const mapsUrl =
    restaurant.latitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${restaurant.latitude},${restaurant.longitude}`
      : null;

  return (
    <section>
      <Link to="/explorar" className="back-link">
        ← Volver a los locales
      </Link>
      <PageHeader
        title={restaurant.name}
        subtitle={[restaurant.category, restaurant.campus.name, restaurant.address].filter(Boolean).join(" · ")}
        actions={
          <>
            {mapsUrl && (
              <a className="btn btn-ghost" href={mapsUrl} target="_blank" rel="noreferrer">
                Cómo llegar
              </a>
            )}
            {restaurant.permissions.manage_menu && (
              <Link className="btn btn-primary" to={`/mis-locales/${restaurant.id}/carta`}>
                Administrar carta
              </Link>
            )}
          </>
        }
      />
      {restaurant.description && <p className="lead">{restaurant.description}</p>}
      <Notice notice={notice} onClose={closeNotice} />

      {user?.role === "student" && (
        <div className="callout">
          Tu saldo del mes: <Money value={user.balance} className="strong" />. Toca <em>«Lo comí hoy»</em> para descontarlo.
        </div>
      )}
      {!user && (
        <div className="callout">
          <Link to="/login">Ingresa</Link> para registrar lo que comes y llevar el control de tu beca.
        </div>
      )}

      {sections.length === 0 && <p className="muted">Este local aún no publica su carta.</p>}

      {sections.map(([category, items]) => (
        <div key={category} className="menu-section">
          <h2>{category}</h2>
          <ul className="menu-list">
            {items.map((item) => {
              const overBudget = user?.role === "student" && item.price > user.balance;
              return (
                <li key={item.id} className={`menu-row ${item.available ? "" : "unavailable"}`}>
                  <div>
                    <strong>{item.name}</strong>
                    {item.description && <p className="muted small">{item.description}</p>}
                    {!item.available && <span className="tag tag-muted">No disponible hoy</span>}
                    {overBudget && <span className="tag tag-warning">Supera tu saldo</span>}
                  </div>
                  <div className="menu-row-actions">
                    <Money value={item.price} className="price" />
                    {user?.role === "student" && (
                      <button
                        type="button"
                        className="btn btn-accent btn-sm"
                        disabled={!item.available || registering === item.id}
                        onClick={() => registerConsumption(item)}
                      >
                        {registering === item.id ? "Registrando…" : "Lo comí hoy"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
