import { useCallback, useState } from "react";
import { expensesApi, menuItemsApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { EmptyState, ErrorState, Field, Loading, Money, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";
import { currentMonth, shortDate, todayISO } from "../lib/format.js";

const emptyForm = () => ({ description: "", amount: "", spent_on: todayISO(), menu_item_id: "" });

export function validateExpense(form) {
  const errors = {};
  const amount = Number(form.amount);
  if (!form.menu_item_id && !form.description.trim()) errors.description = "Describe el gasto o elige un plato";
  if (!form.menu_item_id && (!Number.isInteger(amount) || amount <= 0)) errors.amount = "Ingresa un monto entero mayor que 0";
  if (!form.spent_on) errors.spent_on = "Indica la fecha";
  else if (form.spent_on > todayISO()) errors.spent_on = "No puede ser una fecha futura";
  return errors;
}

export default function Expenses() {
  const { refreshUser } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const expenses = useAsync(() => expensesApi.list({ month }), [month]);
  const menuItems = useAsync(() => menuItemsApi.list({ available: "true" }), []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  // Al elegir un plato se completan monto y descripción (igual que lo hace la API).
  const pickMenuItem = (e) => {
    const id = e.target.value;
    const item = (menuItems.data || []).find((m) => String(m.id) === id);
    setForm((f) => ({
      ...f,
      menu_item_id: id,
      amount: item ? String(item.price) : f.amount,
      description: item ? `${item.name} — ${item.restaurant_name}` : f.description,
    }));
  };

  const reset = () => {
    setForm(emptyForm());
    setEditingId(null);
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateExpense(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      description: form.description.trim(),
      amount: form.amount === "" ? null : Number(form.amount),
      spent_on: form.spent_on,
      menu_item_id: form.menu_item_id || null,
    };
    setSaving(true);
    try {
      if (editingId) await expensesApi.update(editingId, payload);
      else await expensesApi.create(payload);
      setNotice({ type: "success", text: editingId ? "Gasto actualizado." : "Gasto registrado." });
      reset();
      expenses.reload();
      refreshUser();
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (expense) => {
    setEditingId(expense.id);
    setErrors({});
    setForm({
      description: expense.description,
      amount: String(expense.amount),
      spent_on: expense.spent_on,
      menu_item_id: expense.menu_item_id ? String(expense.menu_item_id) : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (expense) => {
    if (!window.confirm(`¿Eliminar "${expense.description}"? El monto vuelve a tu saldo.`)) return;
    try {
      await expensesApi.remove(expense.id);
      expenses.setData((list) => list.filter((x) => x.id !== expense.id));
      setNotice({ type: "success", text: "Gasto eliminado." });
      if (editingId === expense.id) reset();
      refreshUser();
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    }
  };

  const total = (expenses.data || []).reduce((sum, x) => sum + x.amount, 0);

  return (
    <section>
      <PageHeader title="Mis gastos" subtitle="Registra lo que comes para que tu panel calcule cuánto te queda." />
      <Notice notice={notice} onClose={closeNotice} />

      <form className="card form-grid" onSubmit={submit} noValidate aria-labelledby="expense-form-title">
        <h2 id="expense-form-title" className="span-all">
          {editingId ? "Editar gasto" : "Nuevo gasto"}
        </h2>
        <Field label="Plato de la carta (opcional)" hint="Si eliges uno, se completa el monto">
          <select value={form.menu_item_id} onChange={pickMenuItem} disabled={menuItems.loading}>
            <option value="">— Gasto libre —</option>
            {(menuItems.data || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.restaurant_name} (${m.price.toLocaleString("es-CL")})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Descripción" error={errors.description} required={!form.menu_item_id}>
          <input value={form.description} onChange={update("description")} placeholder="Almuerzo en el casino" maxLength={200} />
        </Field>
        <Field label="Monto (CLP)" error={errors.amount} required={!form.menu_item_id}>
          <input type="number" min="1" inputMode="numeric" value={form.amount} onChange={update("amount")} />
        </Field>
        <Field label="Fecha" error={errors.spent_on} required>
          <input type="date" max={todayISO()} value={form.spent_on} onChange={update("spent_on")} />
        </Field>
        <div className="form-actions span-all">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Registrar gasto"}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      <div className="list-header">
        <h2>Historial</h2>
        <label className="inline-label">
          Mes
          <input type="month" value={month} max={currentMonth()} onChange={(e) => setMonth(e.target.value)} />
        </label>
      </div>

      {expenses.error && <ErrorState error={expenses.error} onRetry={expenses.reload} />}
      {expenses.loading && !expenses.data && <Loading label="Cargando gastos…" />}
      {expenses.data && expenses.data.length === 0 && (
        <EmptyState title="Sin gastos en este mes">Registra tu primer consumo con el formulario.</EmptyState>
      )}

      {expenses.data && expenses.data.length > 0 && (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Descripción</th>
                <th scope="col" className="num">
                  Monto
                </th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {expenses.data.map((x) => (
                <tr key={x.id}>
                  <td>{shortDate(x.spent_on)}</td>
                  <td>{x.description}</td>
                  <td className="num">
                    <Money value={x.amount} />
                  </td>
                  <td className="row-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(x)}>
                      Editar
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(x)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Total del mes
                </th>
                <td className="num">
                  <Money value={total} className="strong" />
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
