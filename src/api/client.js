import { DEMO_MODE, demoServer } from "../demo/demoMode.js";

// Cliente HTTP único: agrega el token, normaliza errores y avisa cuando la sesión expira (401).
// En modo demo las peticiones las responde el servidor simulado del navegador (src/demo).
const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "balancefood.token";

export class ApiError extends Error {
  constructor(message, status, { code, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export async function request(path, { method = "GET", body, params } = {}) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") query.set(k, v);
  });
  const url = `${BASE_URL}${path}${query.toString() ? `?${query}` : ""}`;

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  if (DEMO_MODE) {
    const result = await demoServer().handle({ method, path, params, body, token });
    response = { status: result.status, ok: result.status >= 200 && result.status < 300, json: async () => result.data };
  } else {
    try {
      response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError("Sin conexión con el servidor", 0);
    }
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Un 401 con token guardado significa sesión vencida o revocada: se cierra la sesión local.
    if (response.status === 401 && token && path !== "/auth/login") {
      tokenStore.clear();
      onUnauthorized();
    }
    throw new ApiError(data?.error || "Ocurrió un error inesperado", response.status, {
      code: data?.code,
      details: data?.details,
    });
  }
  return data;
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body) => request(path, { method: "POST", body }),
  patch: (path, body) => request(path, { method: "PATCH", body }),
  delete: (path) => request(path, { method: "DELETE" }),
};
