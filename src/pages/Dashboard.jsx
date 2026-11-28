import { useState } from "react";
import { Link } from "react-router-dom";
import { authApi, budgetApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorState, Field, Loading, Money, PageHeader, ProgressBar, StatusPill } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";
import { clp, shortDate } from "../lib/format.js";

const ALERT_CLASS = { ok: "alert-success", warning: "alert-warning", danger: "alert-danger" };

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const summary = useAsync(() => budgetApi.summary(), []);
  const [editing, setEditing] = useState(false);
  const [allowance, setAllowance] = useState("");
  const [allowanceError, setAllowanceError] = useState("");
  const [saving, setSaving] = useState(false);

  const saveAllowance = async (e) => {
    e.preventDefault();
    setAllowanceError("");
    setSaving(true);
    try {
      const updated = await authApi.updateProfile({ monthly_allowance: Number(allowance) });
      setUser(updated);
      setEditing(false);
      summary.reload();
    } catch (err) {
      setAllowanceError(fieldErrorsFrom(err).monthly_allowance || messageFor(err));
    } finally {
      setSaving(false);
    }
  };

  if (summary.loading && !summary.data) return <Loading label="Calculando tu mes…" />;
  if (summary.error) return <ErrorState error={summary.error} onRetry={summary.reload} />;

  const s = summary.data;
  const maxDay = Math.max(1, ...s.last_days.map((d) => d.total));

  return (
    <section>
      <PageHeader
        title={`Hola, ${user.name.split(" ")[0]}`}
        subtitle="Así va tu beca de alimentación este mes."
        actions={
          <Link className="btn btn-primary" to="/recomendador">
            ¿Qué como hoy?
          </Link>
        }
      />

      <div className={`alert ${ALERT_CLASS[s.alert.level]}`} role={s.alert.level === "ok" ? "status" : "alert"}>
        {s.alert.message}
      </div>

      <div className="stats">
        <div className="card stat stat-hero">
          <span className="stat-label">Saldo disponible</span>
          <Money value={s.balance} className={`stat-value ${s.balance < 0 ? "negative" : ""}`} />
          <ProgressBar value={s.spent} max={s.monthly_allowance} label="Porcentaje de la beca gastado" />
          <span className="muted small">
            Gastaste {clp(s.spent)} de {clp(s.monthly_allowance)}
          </span>
        </div>
        <div className="card stat">
          <span className="stat-label">Puedes gastar hoy</span>
          <Money value={s.daily_budget} className="stat-value" />
          <StatusPill status={s.status} />
        </div>
        <div className="card stat">
          <span className="stat-label">Días hábiles restantes</span>
          <span className="stat-value">{s.remaining_business_days}</span>
          <span className="muted small">Promedio diario: {clp(s.average_daily_spend)}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">Proyección a fin de mes</span>
          <Money value={s.projected_end_balance} className={`stat-value ${s.projected_end_balance < 0 ? "negative" : ""}`} />
          <span className="muted small">{s.runs_out_on ? `Se agotaría el ${shortDate(s.runs_out_on)}` : "Si mantienes tu ritmo"}</span>
        </div>
      </div>

      <div className="two-cols">
        <div className="card">
          <h2>Últimos 7 días</h2>
          <div className="bars" role="img" aria-label="Gasto diario de los últimos 7 días">
            {s.last_days.map((d) => (
              <div key={d.date} className="bar-col" title={`${shortDate(d.date)}: ${clp(d.total)}`}>
                <span className="bar-amount">{d.total ? clp(d.total) : ""}</span>
                <div className="bar" style={{ height: `${Math.round((d.total / maxDay) * 100)}%` }} />
                <span className="bar-label">{shortDate(d.date)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>¿En qué se va tu beca?</h2>
          {s.by_category.length === 0 ? (
            <p className="muted">Aún no registras gastos este mes.</p>
          ) : (
            <ul className="category-list">
              {s.by_category.map((c) => (
                <li key={c.category}>
                  <span>{c.category}</span>
                  <ProgressBar value={c.total} max={s.spent} label={`Gasto en ${c.category}`} />
                  <Money value={c.total} />
                </li>
              ))}
            </ul>
          )}
          <Link to="/gastos" className="small">
            Ver todos mis gastos →
          </Link>
        </div>
      </div>

      <div className="card">
        <h2>Monto mensual de tu beca</h2>
        {editing ? (
          <form className="inline-form" onSubmit={saveAllowance} noValidate>
            <Field label="Monto (CLP)" error={allowanceError}>
              <input type="number" min="0" step="500" value={allowance} onChange={(e) => setAllowance(e.target.value)} autoFocus />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </form>
        ) : (
          <p>
            <Money value={s.monthly_allowance} className="strong" /> al mes.{" "}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setAllowance(String(s.monthly_allowance));
                setEditing(true);
              }}
            >
              Cambiar
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
