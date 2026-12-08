import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { campusesApi, restaurantsApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { EmptyState, ErrorState, Field, Loading, Money, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";

const emptyForm = { name: "", campus_id: "", category: "", address: "", description: "", latitude: "", longitude: "" };

// Comercio: administra sus locales. Administrador: ve y administra todos.
export default function MyRestaurants() {
  const { user } = useAuth();
  const restaurants = useAsync(() => restaurantsApi.mine(), []);
  const campuses = useAsync(() => campusesApi.list(), []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
    setErrors({});
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setNotice({ type: "error", text: "Tu navegador no permite obtener la ubicación." });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      () => {
        setNotice({ type: "error", text: "No pudimos obtener tu ubicación. Ingresa las coordenadas a mano." });
        setLocating(false);
      }
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = "Ingresa el nombre del local";
    if (!form.campus_id) found.campus = "Elige el campus";
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      ...form,
      name: form.name.trim(),
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
    };
    setSaving(true);
    try {
      if (editingId) await restaurantsApi.update(editingId, payload);
      else await restaurantsApi.create(payload);
      setNotice({ type: "success", text: editingId ? "Local actualizado." : "Local creado. Ahora agrega su carta." });
      reset();
      restaurants.reload();
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (r) => {
    setEditingId(r.id);
    setErrors({});
    setForm({
      name: r.name,
      campus_id: String(r.campus.id),
      category: r.category || "",
      address: r.address || "",
      description: r.description || "",
      latitude: r.latitude ?? "",
      longitude: r.longitude ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (r) => {
    if (!window.confirm(`¿Eliminar "${r.name}" y toda su carta? Esta acción no se puede deshacer.`)) return;
    try {
      await restaurantsApi.remove(r.id);
      restaurants.setData((list) => list.filter((x) => x.id !== r.id));
      setNotice({ type: "success", text: "Local eliminado." });
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    }
  };

  return (
    <section>
      <PageHeader
        title={user.role === "admin" ? "Gestionar locales" : "Mis locales"}
        subtitle={user.role === "admin" ? "Como administrador puedes editar cualquier local." : "Publica tus locales y mantén su carta al día."}
      />
      <Notice notice={notice} onClose={closeNotice} />

      <form className="card form-grid" onSubmit={submit} noValidate aria-labelledby="restaurant-form-title">
        <h2 id="restaurant-form-title" className="span-all">
          {editingId ? "Editar local" : "Nuevo local"}
        </h2>
        <Field label="Nombre" error={errors.name} required>
          <input value={form.name} onChange={update("name")} maxLength={120} />
        </Field>
        <Field label="Campus" error={errors.campus} required>
          <select value={form.campus_id} onChange={update("campus_id")}>
            <option value="">Selecciona…</option>
            {(campuses.data || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Categoría" error={errors.category} hint="Casino, cafetería, food truck…">
          <input value={form.category} onChange={update("category")} />
        </Field>
        <Field label="Dirección" error={errors.address}>
          <input value={form.address} onChange={update("address")} />
        </Field>
        <Field label="Descripción" error={errors.description}>
          <textarea rows={2} value={form.description} onChange={update("description")} />
        </Field>
        <div className="coords">
          <Field label="Latitud" error={errors.latitude || errors.base}>
            <input type="number" step="0.000001" value={form.latitude} onChange={update("latitude")} />
          </Field>
          <Field label="Longitud" error={errors.longitude}>
            <input type="number" step="0.000001" value={form.longitude} onChange={update("longitude")} />
          </Field>
          <button type="button" className="btn btn-ghost btn-sm" onClick={useMyLocation} disabled={locating}>
            {locating ? "Ubicando…" : "Usar mi ubicación"}
          </button>
        </div>
        <div className="form-actions span-all">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Crear local"}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {restaurants.error && <ErrorState error={restaurants.error} onRetry={restaurants.reload} />}
      {restaurants.loading && !restaurants.data && <Loading label="Cargando tus locales…" />}
      {restaurants.data && restaurants.data.length === 0 && (
        <EmptyState title="Todavía no tienes locales">Crea el primero con el formulario de arriba.</EmptyState>
      )}

      <div className="card-grid">
        {(restaurants.data || []).map((r) => (
          <article key={r.id} className="card restaurant-card">
            <div className="restaurant-card-head">
              <span className="tag">{r.category || "Local"}</span>
              <span className="muted small">{r.campus.name}</span>
            </div>
            <h3>{r.name}</h3>
            <p className="muted small">
              {r.cheapest_price ? (
                <>
                  Carta desde <Money value={r.cheapest_price} />
                </>
              ) : (
                "Sin platos publicados"
              )}
            </p>
            <div className="card-actions">
              <Link className="btn btn-primary btn-sm" to={`/mis-locales/${r.id}/carta`}>
                Carta
              </Link>
              {r.permissions.update && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(r)}>
                  Editar
                </button>
              )}
              {r.permissions.destroy && (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r)}>
                  Eliminar
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
