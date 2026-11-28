import { useEffect } from "react";
import { messageFor } from "../lib/errors.js";
import { clp, STATUS_LABELS } from "../lib/format.js";

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Loading({ label = "Cargando…" }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p className="muted">{children}</p>}
    </div>
  );
}

// Error de carga con opción de reintentar (sin conexión, servidor caído, 404…).
export function ErrorState({ error, onRetry }) {
  return (
    <div className="alert alert-danger" role="alert">
      <span>{messageFor(error)}</span>
      {onRetry && error?.status !== 403 && error?.status !== 404 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}

// Mensaje de éxito o error que se cierra solo a los pocos segundos.
export function Notice({ notice, onClose }) {
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  if (!notice) return null;
  return (
    <div className={`alert ${notice.type === "error" ? "alert-danger" : "alert-success"}`} role={notice.type === "error" ? "alert" : "status"}>
      <span>{notice.text}</span>
      <button type="button" className="icon-btn" aria-label="Cerrar mensaje" onClick={onClose}>
        ×
      </button>
    </div>
  );
}

// Campo de formulario con su etiqueta y el error de validación (422) debajo.
export function Field({ label, error, hint, children, required }) {
  return (
    <label className={`field ${error ? "has-error" : ""}`}>
      <span className="field-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      {children}
      {hint && !error && <small className="muted">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABELS[status] || status}</span>;
}

export function Money({ value, className = "" }) {
  return <span className={`money ${className}`}>{clp(value)}</span>;
}

export function ProgressBar({ value, max, label }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const tone = pct >= 90 ? "danger" : pct >= 70 ? "warning" : "ok";
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-fill progress-${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
