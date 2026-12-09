import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { Field } from "../components/ui.jsx";
import { messageFor } from "../lib/errors.js";
import { DEMO_MODE, DEMO_PASSWORD, DEMO_USERS } from "../demo/demoMode.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "Ingresa tu correo";
  else if (!EMAIL_RE.test(email.trim())) errors.email = "El correo no tiene un formato válido";
  if (!password) errors.password = "Ingresa tu contraseña";
  return errors;
}

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      // "/" redirige a la página de inicio de cada rol.
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setFormError(messageFor(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-hero">
        <h1>Que tu beca JUNAEB llegue a fin de mes</h1>
        <p>Compara precios reales de los locales de tu campus, registra lo que comes y sabe cuánto puedes gastar hoy.</p>
      </div>

      <form className="card auth-card" onSubmit={submit} noValidate aria-labelledby="login-title">
        <h2 id="login-title">Ingresar</h2>
        {sessionExpired && (
          <div className="alert alert-warning" role="status">
            Tu sesión expiró. Vuelve a ingresar para continuar.
          </div>
        )}
        {formError && (
          <div className="alert alert-danger" role="alert">
            {formError}
          </div>
        )}
        <Field label="Correo" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={update("email")} placeholder="nombre@utem.cl" />
        </Field>
        <Field label="Contraseña" error={errors.password}>
          <input type="password" autoComplete="current-password" value={form.password} onChange={update("password")} />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Ingresando…" : "Ingresar"}
        </button>
        {DEMO_MODE && (
          <div className="demo-users">
            <span className="muted small">Usuarios de prueba (contraseña {DEMO_PASSWORD}):</span>
            <div className="demo-users-row">
              {DEMO_USERS.map((u) => (
                <button key={u.email} type="button" className="chip" onClick={() => setForm({ email: u.email, password: DEMO_PASSWORD })}>
                  {u.role}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="muted small">
          ¿Primera vez? <Link to="/registro">Crea tu cuenta</Link> · <Link to="/explorar">Ver locales sin cuenta</Link>
        </p>
      </form>
    </section>
  );
}
