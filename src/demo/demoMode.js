import { createDemoServer } from "./demoServer.js";

// Modo demo: se activa al compilar con VITE_DEMO_MODE=true (npm run build:demo).
// La app usa un servidor simulado en el navegador con los mismos endpoints y reglas que la API.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

const browserStorage = {
  getItem: async (key) => window.localStorage.getItem(key),
  setItem: async (key, value) => window.localStorage.setItem(key, value),
  removeItem: async (key) => window.localStorage.removeItem(key),
};

let server;
export function demoServer() {
  server ||= createDemoServer({ storage: browserStorage, latencyMs: 150 });
  return server;
}

// Borra los datos de la demo (y la sesión) y recarga la página con los datos de ejemplo.
export async function resetDemo() {
  await demoServer().reset();
  window.localStorage.removeItem("balancefood.token");
  window.location.hash = "#/";
  window.location.reload();
}

export const DEMO_USERS = [
  { role: "Estudiante", email: "estudiante@balancefood.cl" },
  { role: "Comercio", email: "comercio@balancefood.cl" },
  { role: "Admin", email: "admin@balancefood.cl" },
];
export const DEMO_PASSWORD = "Password123";
