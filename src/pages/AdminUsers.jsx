import { useCallback, useState } from "react";
import { adminApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { ErrorState, Loading, Notice, PageHeader } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";
import { messageFor } from "../lib/errors.js";
import { ROLE_LABELS } from "../lib/format.js";

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [roleFilter, setRoleFilter] = useState("");
  const users = useAsync(() => adminApi.users({ role: roleFilter }), [roleFilter]);
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const closeNotice = useCallback(() => setNotice(null), []);

  const changeRole = async (target, role) => {
    setSavingId(target.id);
    try {
      const updated = await adminApi.updateRole(target.id, role);
      users.setData((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      setNotice({ type: "success", text: `${updated.name} ahora es ${ROLE_LABELS[updated.role].toLowerCase()}.` });
    } catch (err) {
      setNotice({ type: "error", text: messageFor(err) });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section>
      <PageHeader title="Usuarios y roles" subtitle="Asigna el rol de cada cuenta. No puedes cambiar tu propio rol." />
      <Notice notice={notice} onClose={closeNotice} />

      <div className="chips" role="group" aria-label="Filtrar por rol">
        {["", "student", "merchant", "admin"].map((r) => (
          <button key={r || "all"} type="button" className={`chip ${roleFilter === r ? "active" : ""}`} onClick={() => setRoleFilter(r)}>
            {r ? ROLE_LABELS[r] : "Todos"}
          </button>
        ))}
      </div>

      {users.error && <ErrorState error={users.error} onRetry={users.reload} />}
      {users.loading && !users.data && <Loading label="Cargando usuarios…" />}

      {users.data && (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    {u.id === me.id ? (
                      <span className={`role-badge role-${u.role}`}>{ROLE_LABELS[u.role]} (tú)</span>
                    ) : (
                      <select
                        aria-label={`Rol de ${u.name}`}
                        value={u.role}
                        disabled={savingId === u.id}
                        onChange={(e) => changeRole(u, e.target.value)}
                      >
                        {Object.entries(ROLE_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    )}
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
