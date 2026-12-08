import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { budgetApi, campusesApi } from "../api/endpoints.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { EmptyState, ErrorState, Field, Loading, Money, PageHeader, StatusPill } from "../components/ui.jsx";
import { useAsync } from "../hooks/useAsync.js";

// Simulador: mueve el saldo y la API recalcula el presupuesto diario y los platos que alcanzan.
export default function Recommender() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(Math.max(0, user.balance ?? 0));
  const [debounced, setDebounced] = useState(balance);
  const [campusId, setCampusId] = useState("");
  const campuses = useAsync(() => campusesApi.list(), []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(balance), 300);
    return () => clearTimeout(t);
  }, [balance]);

  const reco = useAsync(
    () => budgetApi.recommendations({ budget: debounced, campus_id: campusId }),
    [debounced, campusId]
  );

  const max = Math.max(150000, user.monthly_allowance || 0);

  return (
    <section>
      <PageHeader title="¿Qué como hoy?" subtitle="Platos que caben en tu presupuesto diario sin que la beca se acabe antes de fin de mes." />

      <div className="card simulator">
        <Field label={`Saldo a repartir: ${new Intl.NumberFormat("es-CL").format(balance)} CLP`} hint="Parte con tu saldo real; muévelo para simular.">
          <input type="range" min="0" max={max} step="500" value={balance} onChange={(e) => setBalance(Number(e.target.value))} />
        </Field>
        <Field label="Campus">
          <select value={campusId} onChange={(e) => setCampusId(e.target.value)}>
            <option value="">Todos los campus</option>
            {(campuses.data || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {reco.data && (
          <div className="simulator-result">
            <span>
              Quedan <strong>{reco.data.remaining_days}</strong> días hábiles: puedes gastar hasta
            </span>
            <Money value={reco.data.daily_budget} className="stat-value" />
            <StatusPill status={reco.data.status} />
          </div>
        )}
      </div>

      {reco.error && <ErrorState error={reco.error} onRetry={reco.reload} />}
      {reco.loading && !reco.data && <Loading label="Buscando opciones…" />}
      {reco.data && reco.data.recommendations.length === 0 && (
        <EmptyState title="Ningún plato cabe en ese presupuesto">Prueba con otro campus o revisa tu saldo.</EmptyState>
      )}

      <ol className="reco-list" aria-busy={reco.loading}>
        {(reco.data?.recommendations || []).map((item, index) => (
          <li key={item.id} className="card reco-item">
            <span className="reco-rank">{index + 1}</span>
            <div>
              <strong>{item.name}</strong>
              <span className="muted small">
                {item.restaurant_name} · {item.campus_name}
              </span>
            </div>
            <Money value={item.price} className="price" />
            <Link className="btn btn-ghost btn-sm" to={`/locales/${item.restaurant_id}`}>
              Ver local
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
