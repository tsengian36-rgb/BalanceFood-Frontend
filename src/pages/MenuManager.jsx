import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { menuItemsApi, restaurantsApi } from "../api/endpoints.js";
import { EmptyState, ErrorState, Field, Loading, Money, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";
import Forbidden from "./Forbidden.jsx";

const emptyForm = { name: "", price: "", category: "", description: "", available: true };

export function validateMenuItem(form) {
  const errors = {};
  const price = Number(form.price);
  if (!form.name.trim()) errors.name = "Ingresa el nombre del plato";
  if (!Number.isInteger(price) || price <= 0) errors.price = "El precio debe ser un entero mayor que 0";
  else if (price > 100000) errors.price = "El precio no puede superar $100.000";
  return errors;
}

export default function MenuManager() {
  const { id } = useParams();
  const restaurant = useAsync(() => restaurantsApi.get(id), [id]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const update = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateMenuItem(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = { ...form, name: form.name.trim(), price: Number(form.price), restaurant_id: Number(id) };
    setSaving(true);
    try {
      if (editingId) await menuItemsApi.update(editingId, payload);
      else await menuItemsApi.create(payload);
      setNotice({ type: "success", text: editingId ? "Plato actualizado." : "Plato agregado a la carta." });
      reset();
      restaurant.reload();
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailable = async (item) => {
    try {
      await menuItemsApi.update(item.id, { available: !item.available });
      restaurant.setData((r) => ({
        ...r,
        menu_items: r.menu_items.map((m) => (m.id === item.id ? { ...m, available: !m.available } : m)),
      }));
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`¿Quitar "${item.name}" de la carta?`)) return;
    try {
      await menuItemsApi.remove(item.id);
      restaurant.setData((r) => ({ ...r, menu_items: r.menu_items.filter((m) => m.id !== item.id) }));
      setNotice({ type: "success", text: "Plato eliminado." });
      if (editingId === item.id) reset();
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    }
  };

  if (restaurant.loading && !restaurant.data) return <Loading label="Cargando carta…" />;
  if (restaurant.error) return <ErrorState error={restaurant.error} onRetry={restaurant.reload} />;
  // La API igual respondería 403, pero si el local no es suyo ni siquiera se muestra el formulario.
  if (!restaurant.data.permissions.manage_menu) return <Forbidden />;

  const r = restaurant.data;
  return (
    <section>
      <Link to="/mis-locales" className="back-link">
        ← Volver a mis locales
      </Link>
      <PageHeader
        title={`Carta de ${r.name}`}
        subtitle={`${r.campus.name} · ${r.menu_items.length} platos`}
        actions={
          <Link className="btn btn-ghost" to={`/locales/${r.id}`}>
            Ver como estudiante
          </Link>
        }
      />
      <Notice notice={notice} onClose={closeNotice} />

      <form className="card form-grid" onSubmit={submit} noValidate aria-labelledby="menu-form-title">
        <h2 id="menu-form-title" className="span-all">
          {editingId ? "Editar plato" : "Agregar plato"}
        </h2>
        <Field label="Nombre" error={errors.name} required>
          <input value={form.name} onChange={update("name")} maxLength={120} />
        </Field>
        <Field label="Precio (CLP)" error={errors.price} required>
          <input type="number" min="1" max="100000" inputMode="numeric" value={form.price} onChange={update("price")} />
        </Field>
        <Field label="Categoría" error={errors.category} hint="Almuerzo, desayuno, snack, bebidas…">
          <input value={form.category} onChange={update("category")} maxLength={60} />
        </Field>
        <Field label="Descripción" error={errors.description}>
          <input value={form.description} onChange={update("description")} maxLength={500} />
        </Field>
        <label className="check span-all">
          <input type="checkbox" checked={form.available} onChange={update("available")} /> Disponible hoy
        </label>
        <div className="form-actions span-all">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Agregar plato"}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {r.menu_items.length === 0 ? (
        <EmptyState title="La carta está vacía">Agrega el primer plato para que los estudiantes lo vean.</EmptyState>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th scope="col">Plato</th>
                <th scope="col">Categoría</th>
                <th scope="col" className="num">
                  Precio
                </th>
                <th scope="col">Disponible</th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {r.menu_items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.category || "—"}</td>
                  <td className="num">
                    <Money value={item.price} />
                  </td>
                  <td>
                    <label className="switch">
                      <input type="checkbox" checked={item.available} onChange={() => toggleAvailable(item)} />
                      <span className="sr-only">Disponible {item.name}</span>
                      <span className="switch-ui" aria-hidden="true" />
                    </label>
                  </td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditingId(item.id);
                        setErrors({});
                        setForm({
                          name: item.name,
                          price: String(item.price),
                          category: item.category || "",
                          description: item.description || "",
                          available: item.available,
                        });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Editar
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(item)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
