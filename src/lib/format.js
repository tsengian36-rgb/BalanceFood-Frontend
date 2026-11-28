// Formato de moneda chilena: 3500 -> "$3.500"
export function clp(value) {
  const n = Number(value ?? 0);
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString("es-CL")}`;
}

// "2026-11-28" -> "28 nov" (se interpreta como fecha local, sin desfase de zona horaria)
export function shortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}

export function todayISO() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function currentMonth() {
  return todayISO().slice(0, 7);
}

export const ROLE_LABELS = { student: "Estudiante", merchant: "Comercio", admin: "Administrador" };

export const STATUS_LABELS = { critico: "Crítico", medio: "Ajustado", holgado: "Holgado" };
