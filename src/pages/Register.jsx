import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { Field } from "../components/ui.jsx";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";

const ROLES = [
  { value: "student", title: "Soy estudiante", text: "Controlo mi beca y busco dónde comer." },
  { value: "merchant", title: "Tengo un local", text: "Publico mi carta y mis precios." },
];

export default function Register() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", monthly_allowance: "", role: "student" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const validate = () => {
    const found = {};
    if (!form.name.trim()) found.name = "Ingresa tu nombre";
    if (!form.email.trim()) found.email = "Ingresa tu correo";
    if (form.password.length < 8) found.password = "Debe tener al menos 8 caracteres";
    if (form.role === "student" && form.monthly_allowance !== "" && Number(form.monthly_allowance) < 0) {
      found.monthly_allowance = "Debe ser un monto positivo";
    }
    return found;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await signup({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        monthly_allowance: form.role === "student" && form.monthly_allowance !== "" ? Number(form.monthly_allowance) : 0,
      });
      navigate("/", { replace: true });
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-hero">
        <h1>Crea tu cuenta</h1>
        <p>Los estudiantes ven cuánto pueden gastar cada día. Los locales publican su carta con precios reales.</p>
      </div>

      <form className="card auth-card" onSubmit={submit} noValidate aria-labelledby="register-title">
        <h2 id="register-title">Registro</h2>
        {formError && (
          <div className="alert alert-danger" role="alert">
            {formError}
          </div>
        )}

        <fieldset className="role-picker">
          <legend className="field-label">¿Cómo usarás BalanceFood?</legend>
          {ROLES.map((r) => (
            <label key={r.value} className={`role-option ${form.role === r.value ? "selected" : ""}`}>
              <input type="radio" name="role" value={r.value} checked={form.role === r.value} onChange={update("role")} />
              <strong>{r.title}</strong>
              <small>{r.text}</small>
            </label>
          ))}
        </fieldset>

        <Field label={form.role === "merchant" ? "Nombre del local o responsable" : "Nombre"} error={errors.name} required>
          <input autoComplete="name" value={form.name} onChange={update("name")} />
        </Field>
        <Field label="Correo" error={errors.email} required>
          <input type="email" autoComplete="email" value={form.email} onChange={update("email")} placeholder="nombre@utem.cl" />
        </Field>
        <Field label="Contraseña" error={errors.password} hint="Mínimo 8 caracteres" required>
          <input type="password" autoComplete="new-password" value={form.password} onChange={update("password")} />
        </Field>
        {form.role === "student" && (
          <Field label="Monto mensual de tu beca (CLP)" error={errors.monthly_allowance} hint="Puedes cambiarlo después en tu panel">
            <input type="number" min="0" step="500" inputMode="numeric" value={form.monthly_allowance} onChange={update("monthly_allowance")} placeholder="47000" />
          </Field>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Creando cuenta…" : "Crear cuenta"}
        </button>
        <p className="muted small">
          ¿Ya tienes cuenta? <Link to="/login">Ingresa</Link>
        </p>
      </form>
    </section>
  );
}
