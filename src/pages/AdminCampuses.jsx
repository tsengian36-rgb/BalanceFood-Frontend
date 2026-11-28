import { useCallback, useState } from "react";
import { campusesApi } from "../api/endpoints.js";
import { EmptyState, ErrorState, Field, Loading, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";

const emptyForm = { name: "", address: "", latitude: "", longitude: "" };

// CRUD de campus: exclusivo del administrador (la API responde 403 a los demás roles).
export default function AdminCampuses() {
  const campuses = useAsync(() => campusesApi.list(), []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrors({ name: "Ingresa el nombre del campus" });
      return;
    }
    const payload = {
      name: form.name.trim(),
      address: form.address,
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
    };
    setSaving(true);
    try {
      if (editingId) await campusesApi.update(editingId, payload);
      else await campusesApi.create(payload);
      setNotice({ type: "success", text: editingId ? "Campus actualizado." : "Campus creado." });
      reset();
      campuses.reload();
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (campus) => {
    if (!window.confirm(`¿Eliminar el campus "${campus.name}"?`)) return;
    try {
      await campusesApi.remove(campus.id);
      campuses.setData((list) => list.filter((c) => c.id !== campus.id));
      setNotice({ type: "success", text: "Campus eliminado." });
    } catch (err) {
      // 422: el campus todavía tiene locales; la API explica el motivo.
      const detail = err.status === 422 ? err.details?.base?.[0] : null;
      setNotice({ type: "error", text: detail || messageFor(err) });
    }
  };

  return (
    <section>
      <PageHeader title="Campus" subtitle="Sedes donde se agrupan los locales del catálogo." />
      <Notice notice={notice} onClose={closeNotice} />

      <form className="card form-grid" onSubmit={submit} noValidate aria-labelledby="campus-form-title">
        <h2 id="campus-form-title" className="span-all">
          {editingId ? "Editar campus" : "Nuevo campus"}
        </h2>
        <Field label="Nombre" error={errors.name} required>
          <input value={form.name} onChange={update("name")} maxLength={120} />
        </Field>
        <Field label="Dirección" error={errors.address}>
          <input value={form.address} onChange={update("address")} />
        </Field>
        <Field label="Latitud" error={errors.latitude}>
          <input type="number" step="0.000001" value={form.latitude} onChange={update("latitude")} />
        </Field>
        <Field label="Longitud" error={errors.longitude}>
          <input type="number" step="0.000001" value={form.longitude} onChange={update("longitude")} />
        </Field>
        <div className="form-actions span-all">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Crear campus"}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {campuses.error && <ErrorState error={campuses.error} onRetry={campuses.reload} />}
      {campuses.loading && !campuses.data && <Loading />}
      {campuses.data && campuses.data.length === 0 && <EmptyState title="No hay campus registrados" />}

      {campuses.data && campuses.data.length > 0 && (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th scope="col">Campus</th>
                <th scope="col">Dirección</th>
                <th scope="col" className="num">
                  Locales
                </th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {campuses.data.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.address || "—"}</td>
                  <td className="num">{c.restaurants_count ?? 0}</td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditingId(c.id);
                        setErrors({});
                        setForm({ name: c.name, address: c.address || "", latitude: c.latitude ?? "", longitude: c.longitude ?? "" });
                      }}
                    >
                      Editar
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(c)}>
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
