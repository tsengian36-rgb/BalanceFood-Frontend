import { createDemoServer } from "../demo/demoServer.js";

// Modo demo (npm run build:demo): servidor simulado en el navegador con las reglas de la API.
function memoryStorage() {
  const data = new Map();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => data.set(k, v), removeItem: async (k) => data.delete(k) };
}

describe("servidor de la demo", () => {
  let demo;
  const login = async (email) => (await demo.handle({ method: "POST", path: "/auth/login", body: { email, password: "Password123" } })).data.token;

  beforeEach(() => {
    demo = createDemoServer({ storage: memoryStorage(), now: () => new Date(2026, 11, 9) });
  });

  it("responde 401 sin sesión y 403 cuando el rol no corresponde", async () => {
    expect((await demo.handle({ path: "/expenses" })).status).toBe(401);
    const token = await login("comercio@balancefood.cl");
    expect((await demo.handle({ method: "POST", path: "/campuses", token, body: { campus: { name: "Nuevo" } } })).status).toBe(403);
  });

  it("el administrador gestiona campus y no puede quitarse su propio rol", async () => {
    const token = await login("admin@balancefood.cl");
    const created = await demo.handle({ method: "POST", path: "/campuses", token, body: { campus: { name: "Campus Providencia" } } });
    expect(created.status).toBe(201);
    const blocked = await demo.handle({ method: "DELETE", path: "/campuses/1", token });
    expect(blocked).toMatchObject({ status: 422, data: { code: "invalid" } });
    expect((await demo.handle({ method: "PATCH", path: "/admin/users/1", token, body: { user: { role: "student" } } })).status).toBe(403);
  });

  it("guarda los cambios: lo que edita un comercio lo ve después cualquier visitante", async () => {
    const token = await login("comercio@balancefood.cl");
    await demo.handle({ method: "PATCH", path: "/menu_items/1", token, body: { menu_item: { price: 2990 } } });
    const { data } = await demo.handle({ path: "/restaurants/1" });
    expect(data.menu_items.find((m) => m.id === 1).price).toBe(2990);
    expect(data.permissions).toEqual({ update: false, destroy: false, manage_menu: false });
  });
});
