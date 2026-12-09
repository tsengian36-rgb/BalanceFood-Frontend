// Modo demo de BalanceFood: replica la API Rails dentro de la app, sin servidor.
//
// Sirve para mostrar el proyecto aunque la API publicada no esté disponible. Implementa los mismos
// endpoints, reglas de rol (Pundit), validaciones (422 por campo), resumen mensual, recomendador y
// orden por cercanía que la API real, sobre datos de ejemplo guardados en el dispositivo
// (localStorage en la web, AsyncStorage en el teléfono). Nada sale del dispositivo.
//
// Uso: const demo = createDemoServer({ storage }); const { status, data } = await demo.handle(...)
// `storage` es cualquier objeto con getItem/setItem/removeItem (síncronos o asíncronos).

export const DEMO_STORAGE_KEY = "balancefood_demo_db";
const DB_VERSION = 1;
const PASSWORD = "Password123";
const CRITICAL_LIMIT = 3000;
const MEDIUM_LIMIT = 5000;
const RECOMMENDATION_LIMIT = 20;
const SESSION_HOURS = 24;

// ---------- Fechas (calendario local, igual que Date.current con zona America/Santiago) ----------
const pad = (n) => String(n).padStart(2, "0");
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isoDate(d) === s ? d : null;
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const isBusinessDay = (d) => d.getDay() !== 0 && d.getDay() !== 6;
function daysBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
const remainingInMonth = (d) => daysBetween(d, endOfMonth(d)).filter(isBusinessDay).length;
const elapsedInMonth = (d) => daysBetween(startOfMonth(d), d).filter(isBusinessDay).length;
const upcomingInMonth = (d) => daysBetween(addDays(d, 1), endOfMonth(d)).filter(isBusinessDay);
const clp = (n) => `$${Math.round(n).toLocaleString("es-CL").replace(/,/g, ".")}`;

// ---------- Datos de ejemplo (los mismos de db/seeds.rb, con más gastos para el panel) ----------
function seed(today) {
  const at = new Date().toISOString();
  const users = [
    { id: 1, name: "Administración BalanceFood", email: "admin@balancefood.cl", role: "admin", monthly_allowance: 0 },
    { id: 2, name: "Casino Don Lucho", email: "comercio@balancefood.cl", role: "merchant", monthly_allowance: 0 },
    { id: 3, name: "Café La Esquina", email: "comercio2@balancefood.cl", role: "merchant", monthly_allowance: 0 },
    { id: 4, name: "Camila Rojas", email: "estudiante@balancefood.cl", role: "student", monthly_allowance: 47000 },
    { id: 5, name: "Diego Fuentes", email: "estudiante2@balancefood.cl", role: "student", monthly_allowance: 47000 },
  ].map((u) => ({ ...u, password: PASSWORD, created_at: at }));

  const campuses = [
    { id: 1, name: "Casa Central", address: "Dieciocho 161, Santiago", latitude: -33.4489, longitude: -70.6527 },
    { id: 2, name: "Campus Macul", address: "José Pedro Alessandri 1242, Ñuñoa", latitude: -33.4665, longitude: -70.5982 },
  ];

  const catalog = [
    { name: "Casino Don Lucho", campus_id: 2, owner_id: 2, category: "Casino", address: "Interior Campus Macul",
      latitude: -33.4668, longitude: -70.5979, description: "Menú del día con sopa, fondo y postre.",
      items: [["Menú del día", 3200, "Almuerzo"], ["Porotos con riendas", 3500, "Almuerzo"],
              ["Ensalada César", 2900, "Ensaladas"], ["Jugo natural", 1200, "Bebidas"]] },
    { name: "Sándwich Express", campus_id: 2, owner_id: null, category: "Comida rápida", address: "Av. Macul 3200",
      latitude: -33.4702, longitude: -70.5995, description: "Sándwiches y completos al paso.",
      items: [["Completo italiano", 2200, "Snack"], ["Barros Luco", 3300, "Almuerzo"],
              ["Churrasco palta", 3700, "Almuerzo"], ["Café americano", 1000, "Bebidas"]] },
    { name: "Sabor Vegano", campus_id: 1, owner_id: null, category: "Vegetariano", address: "San Ignacio 25, Santiago",
      latitude: -33.4495, longitude: -70.6541, description: "Bowls, guisos y opciones veganas.",
      items: [["Bowl de quinoa", 4200, "Almuerzo"], ["Lasaña de verduras", 4500, "Almuerzo"],
              ["Wrap de falafel", 3600, "Almuerzo"]] },
    { name: "Cafetería Dieciocho", campus_id: 1, owner_id: 2, category: "Cafetería", address: "Dieciocho 120, Santiago",
      latitude: -33.4482, longitude: -70.6522, description: "Desayunos y colaciones para estudiantes.",
      items: [["Desayuno estudiante", 1800, "Desayuno"], ["Pastel de choclo", 3900, "Almuerzo"],
              ["Cazuela de vacuno", 3600, "Almuerzo"], ["Té con queque", 1300, "Snack"]] },
  ];
  const restaurants = [];
  const menuItems = [];
  catalog.forEach((r, i) => {
    const { items, ...attrs } = r;
    restaurants.push({ id: i + 1, ...attrs, created_at: at });
    items.forEach(([name, price, category]) => {
      menuItems.push({ id: menuItems.length + 1, restaurant_id: i + 1, name, price, category, description: null, available: true, created_at: at });
    });
  });

  // Gastos de Camila en los días hábiles ya transcurridos del mes (sin contar hoy).
  const byName = Object.fromEntries(menuItems.map((m) => [m.name, m]));
  const plan = [["Desayuno estudiante"], ["Menú del día"], ["Completo italiano"], ["Té con queque", "Café americano"],
                ["Menú del día"], ["Jugo natural"], ["Barros Luco"]];
  const pastDays = daysBetween(startOfMonth(today), addDays(today, -1)).filter(isBusinessDay).slice(-plan.length);
  const expenses = [];
  pastDays.forEach((day, i) => {
    plan[plan.length - pastDays.length + i].forEach((name) => {
      const item = byName[name];
      const rest = restaurants.find((r) => r.id === item.restaurant_id);
      expenses.push({ id: expenses.length + 1, user_id: 4, menu_item_id: item.id, amount: item.price,
                      description: `${item.name} — ${rest.name}`, spent_on: isoDate(day), created_at: at });
    });
  });
  if (pastDays.length >= 3) {
    expenses.push({ id: expenses.length + 1, user_id: 4, menu_item_id: null, amount: 1500,
                    description: "Sopaipillas con pebre", spent_on: isoDate(pastDays[1]), created_at: at });
  }

  return {
    version: DB_VERSION,
    seq: { users: users.length, campuses: 2, restaurants: restaurants.length, menu_items: menuItems.length, expenses: expenses.length },
    users, campuses, restaurants, menu_items: menuItems, expenses, sessions: {},
  };
}

// ---------- Respuestas ----------
const ok = (data, status = 200) => ({ status, data });
const noContent = () => ({ status: 204, data: null });
const unauthorized = (error) => ({ status: 401, data: { error, code: "unauthorized" } });
const forbidden = () => ({ status: 403, data: { error: "No tienes permisos para realizar esta acción", code: "forbidden" } });
const notFound = () => ({ status: 404, data: { error: "Recurso no encontrado", code: "not_found" } });
const badRequest = (param) => ({ status: 400, data: { error: `Falta el parámetro requerido: ${param}`, code: "bad_request" } });

const LABELS = {
  name: "Nombre", email: "Correo", password: "Contraseña", monthly_allowance: "Monto mensual de la beca", role: "Rol",
  address: "Dirección", latitude: "Latitud", longitude: "Longitud", category: "Categoría", description: "Descripción",
  campus: "Campus", owner: "Dueño", price: "Precio", restaurant: "Local", amount: "Monto", spent_on: "Fecha", menu_item: "Plato",
};

function invalid(errors) {
  const messages = Object.entries(errors).flatMap(([field, msgs]) =>
    msgs.map((m) => (field === "base" ? m : `${LABELS[field] || field} ${m}`)));
  return { status: 422, data: { error: "Revisa los datos ingresados", code: "invalid", details: errors, messages } };
}

function errorBag() {
  const errors = {};
  return {
    errors,
    add: (field, msg) => { (errors[field] ||= []).push(msg); },
    any: () => Object.keys(errors).length > 0,
  };
}

const blank = (v) => v === undefined || v === null || String(v).trim() === "";
const str = (v) => (v === undefined || v === null ? "" : String(v));

// numericality de Rails sobre el valor tal como llegó.
function checkNumber(bag, field, raw, { integer = false, gt, gte, lte, allowNil = false, range } = {}) {
  if (blank(raw)) {
    if (!allowNil) bag.add(field, "debe ser un número");
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) { bag.add(field, "debe ser un número"); return null; }
  if (integer && !Number.isInteger(n)) { bag.add(field, "debe ser un número entero"); return null; }
  if (range && (n < range[0] || n > range[1])) bag.add(field, `debe estar entre ${range[0]}..${range[1]}`);
  if (gt !== undefined && !(n > gt)) bag.add(field, `debe ser mayor que ${gt}`);
  if (gte !== undefined && !(n >= gte)) bag.add(field, `debe ser mayor o igual que ${gte}`);
  if (lte !== undefined && !(n <= lte)) bag.add(field, `debe ser menor o igual que ${lte}`);
  return n;
}

function checkLength(bag, field, value, max) {
  if (str(value).length > max) bag.add(field, `no puede tener más de ${max} caracteres`);
}

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

// ---------- Servidor ----------
export function createDemoServer({ storage, now = () => new Date(), latencyMs = 0 } = {}) {
  if (!storage) throw new Error("createDemoServer necesita un storage");

  async function load() {
    const raw = await storage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      try {
        const db = JSON.parse(raw);
        if (db?.version === DB_VERSION) return db;
      } catch {
        /* datos dañados: se vuelven a crear */
      }
    }
    const fresh = seed(now());
    await storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  const save = (db) => storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));

  async function reset() {
    await storage.removeItem(DEMO_STORAGE_KEY);
    return load();
  }

  async function handle({ method = "GET", path, params = {}, body, token }) {
    if (latencyMs) await new Promise((r) => setTimeout(r, latencyMs));
    const db = await load();
    const ctx = new Context(db, now(), token);
    const response = route(ctx, method.toUpperCase(), path.replace(/\?.*$/, ""), { ...queryOf(path), ...params }, body || {});
    if (ctx.dirty) await save(db);
    return response;
  }

  return { handle, reset, load };
}

function queryOf(path) {
  const i = path.indexOf("?");
  if (i < 0) return {};
  return Object.fromEntries(new URLSearchParams(path.slice(i + 1)));
}

class Context {
  constructor(db, now, token) {
    this.db = db;
    this.now = now;
    this.today = parseDate(isoDate(now));
    this.token = token || null;
    this.dirty = false;
    this.user = null;
    this.authError = null;
    if (this.token) {
      const session = db.sessions[this.token];
      if (!session) this.authError = "La sesión fue cerrada";
      else if (new Date(session.exp) < now) this.authError = "Sesión inválida o expirada";
      else {
        this.user = db.users.find((u) => u.id === session.user_id) || null;
        if (!this.user) this.authError = "Sesión inválida o expirada";
      }
    }
  }

  requireUser() {
    if (this.user) return null;
    return unauthorized(this.token ? this.authError : "Debes iniciar sesión");
  }

  nextId(table) {
    this.db.seq[table] += 1;
    return this.db.seq[table];
  }

  touch() {
    this.dirty = true;
  }
}

// ---------- Serializadores (mismos campos que app/serializers) ----------
function balanceFor(db, user, today) {
  const from = isoDate(startOfMonth(today));
  const to = isoDate(endOfMonth(today));
  const spent = db.expenses.filter((e) => e.user_id === user.id && e.spent_on >= from && e.spent_on <= to)
    .reduce((s, e) => s + e.amount, 0);
  return user.monthly_allowance - spent;
}

function userJson(ctx, u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, monthly_allowance: u.monthly_allowance,
           balance: balanceFor(ctx.db, u, ctx.today), created_at: u.created_at };
}

function campusJson(c, counts) {
  const out = { id: c.id, name: c.name, address: c.address ?? null, latitude: c.latitude ?? null, longitude: c.longitude ?? null };
  if (counts) out.restaurants_count = counts[c.id] || 0;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== null && v !== undefined));
}

const isAdmin = (u) => u?.role === "admin";
const isMerchant = (u) => u?.role === "merchant";
const canManageRestaurant = (u, r) => isAdmin(u) || (isMerchant(u) && r.owner_id === u.id);

function menuItemJson(ctx, m, viewer = ctx.user) {
  const r = ctx.db.restaurants.find((x) => x.id === m.restaurant_id);
  const c = r && ctx.db.campuses.find((x) => x.id === r.campus_id);
  const can = r ? canManageRestaurant(viewer, r) : false;
  return { id: m.id, name: m.name, description: m.description ?? null, price: m.price, category: m.category || "",
           available: m.available, restaurant_id: m.restaurant_id, restaurant_name: r?.name ?? null,
           campus_name: c?.name ?? null, permissions: { update: can, destroy: can } };
}

function restaurantJson(ctx, r, { withMenu = false, distance } = {}) {
  const campus = ctx.db.campuses.find((c) => c.id === r.campus_id);
  const can = canManageRestaurant(ctx.user, r);
  const data = { id: r.id, name: r.name, category: r.category || "", address: r.address || "", description: r.description || "",
                 latitude: r.latitude ?? null, longitude: r.longitude ?? null,
                 campus: { id: r.campus_id, name: campus?.name ?? null }, owner_id: r.owner_id ?? null,
                 permissions: { update: can, destroy: can, manage_menu: can } };
  if (distance !== undefined) data.distance_km = distance === null ? null : Math.round(distance * 100) / 100;
  const items = ctx.db.menu_items.filter((m) => m.restaurant_id === r.id);
  if (withMenu) {
    data.menu_items = items.slice().sort((a, b) => a.name.localeCompare(b.name, "es")).map((m) => menuItemJson(ctx, m));
  } else {
    const prices = items.filter((m) => m.available).map((m) => m.price);
    data.cheapest_price = prices.length ? Math.min(...prices) : null;
  }
  return data;
}

function expenseJson(ctx, e) {
  const m = e.menu_item_id ? ctx.db.menu_items.find((x) => x.id === e.menu_item_id) : null;
  const r = m ? ctx.db.restaurants.find((x) => x.id === m.restaurant_id) : null;
  return { id: e.id, description: e.description, amount: e.amount, spent_on: e.spent_on, menu_item_id: e.menu_item_id ?? null,
           menu_item_name: m?.name ?? null, restaurant_name: r?.name ?? null, created_at: e.created_at };
}

// ---------- Servicios (MonthlySummaryService y BudgetRecommendationService) ----------
const statusFor = (daily) => (daily < CRITICAL_LIMIT ? "critico" : daily < MEDIUM_LIMIT ? "medio" : "holgado");

function summary(ctx) {
  const { db, today, user } = ctx;
  const from = isoDate(startOfMonth(today));
  const to = isoDate(endOfMonth(today));
  const month = db.expenses.filter((e) => e.user_id === user.id && e.spent_on >= from && e.spent_on <= to);
  const spent = month.reduce((s, e) => s + e.amount, 0);
  const balance = user.monthly_allowance - spent;
  const remaining = remainingInMonth(today);
  const daily = balance <= 0 ? 0 : remaining === 0 ? balance : Math.floor(balance / remaining);
  const elapsed = elapsedInMonth(today);
  const avg = elapsed === 0 ? spent : Math.round(spent / elapsed);
  const upcoming = upcomingInMonth(today);
  const projected = balance - avg * upcoming.length;

  let runsOut = null;
  if (balance < 0) runsOut = today;
  else if (avg > 0) {
    let left = balance;
    for (const day of upcoming) {
      left -= avg;
      if (left < 0) { runsOut = day; break; }
    }
  }

  let alert;
  if (balance < 0) alert = { level: "danger", message: "Gastaste más que tu beca de este mes." };
  else if (runsOut) {
    alert = { level: "warning",
              message: `Al ritmo actual tu saldo se agotaría el ${pad(runsOut.getDate())}/${pad(runsOut.getMonth() + 1)}. Intenta no superar ${clp(daily)} por día.` };
  } else if (statusFor(daily) === "critico") alert = { level: "warning", message: "Tu presupuesto diario es bajo: prioriza menús económicos." };
  else alert = { level: "ok", message: "Vas bien: tu saldo alcanza hasta fin de mes." };

  const byCat = {};
  month.forEach((e) => {
    const m = e.menu_item_id ? db.menu_items.find((x) => x.id === e.menu_item_id) : null;
    const cat = m?.category?.trim() ? m.category : "Otros";
    byCat[cat] = (byCat[cat] || 0) + e.amount;
  });

  const lastDays = daysBetween(addDays(today, -6), today).map((d) => {
    const iso = isoDate(d);
    return { date: iso, total: db.expenses.filter((e) => e.user_id === user.id && e.spent_on === iso).reduce((s, e) => s + e.amount, 0) };
  });

  return {
    month: from.slice(0, 7), monthly_allowance: user.monthly_allowance, spent, balance,
    remaining_business_days: remaining, daily_budget: daily, status: statusFor(daily),
    average_daily_spend: avg, projected_end_balance: projected, runs_out_on: runsOut ? isoDate(runsOut) : null,
    alert, by_category: Object.entries(byCat).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
    last_days: lastDays,
  };
}

function recommendations(ctx, params) {
  let budget;
  if (!blank(params.budget)) {
    budget = /^-?\d+$/.test(String(params.budget).trim()) ? Number(params.budget) : null;
    if (budget === null || budget < 0) {
      return { status: 422, data: { error: "El saldo debe ser un número entero mayor o igual a 0", code: "invalid",
                                    details: { budget: ["debe ser un entero mayor o igual a 0"] } } };
    }
  } else budget = balanceFor(ctx.db, ctx.user, ctx.today);
  const balance = Math.max(budget, 0);
  const remaining = remainingInMonth(ctx.today);
  const daily = remaining === 0 ? balance : Math.floor(balance / remaining);
  const campusId = blank(params.campus_id) ? null : Number(params.campus_id);
  const items = ctx.db.menu_items
    .filter((m) => m.available && m.price <= daily)
    .filter((m) => !campusId || ctx.db.restaurants.find((r) => r.id === m.restaurant_id)?.campus_id === campusId)
    .sort((a, b) => b.price - a.price || a.name.localeCompare(b.name, "es"))
    .slice(0, RECOMMENDATION_LIMIT);
  return ok({ balance, remaining_days: remaining, daily_budget: daily, status: statusFor(daily), campus_id: campusId,
              recommendations: items.map((m) => menuItemJson(ctx, m, null)) });
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const rad = (x) => (x * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// ---------- Validaciones de los modelos ----------
function validateUser(db, u, { isNew, password }) {
  const bag = errorBag();
  if (blank(u.name)) bag.add("name", "no puede quedar en blanco");
  checkLength(bag, "name", u.name, 100);
  if (blank(u.email)) bag.add("email", "no puede quedar en blanco");
  else if (!EMAIL_RE.test(u.email)) bag.add("email", "no tiene un formato válido");
  else if (db.users.some((x) => x.email === u.email && x.id !== u.id)) bag.add("email", "ya está en uso");
  if ((isNew || !blank(password)) && str(password).length < 8) bag.add("password", "debe tener al menos 8 caracteres");
  checkNumber(bag, "monthly_allowance", u.monthly_allowance, { integer: true, gte: 0, lte: 500000 });
  return bag;
}

function validateCampus(db, c) {
  const bag = errorBag();
  if (blank(c.name)) bag.add("name", "no puede quedar en blanco");
  else if (db.campuses.some((x) => x.id !== c.id && x.name.toLowerCase() === str(c.name).trim().toLowerCase())) bag.add("name", "ya está en uso");
  checkLength(bag, "name", c.name, 120);
  checkLength(bag, "address", c.address, 200);
  checkNumber(bag, "latitude", c.latitude, { allowNil: true, range: [-90, 90] });
  checkNumber(bag, "longitude", c.longitude, { allowNil: true, range: [-180, 180] });
  return bag;
}

function validateRestaurant(db, r) {
  const bag = errorBag();
  if (!db.campuses.some((c) => c.id === Number(r.campus_id))) bag.add("campus", "es obligatorio");
  if (blank(r.name)) bag.add("name", "no puede quedar en blanco");
  else if (db.restaurants.some((x) => x.id !== r.id && Number(x.campus_id) === Number(r.campus_id)
                                     && x.name.toLowerCase() === str(r.name).trim().toLowerCase())) bag.add("name", "ya existe en este campus");
  checkLength(bag, "name", r.name, 120);
  checkLength(bag, "category", r.category, 120);
  checkLength(bag, "address", r.address, 120);
  checkNumber(bag, "latitude", r.latitude, { allowNil: true, range: [-90, 90] });
  checkNumber(bag, "longitude", r.longitude, { allowNil: true, range: [-180, 180] });
  if (blank(r.latitude) !== blank(r.longitude)) bag.add("base", "Latitud y longitud deben indicarse juntas");
  if (r.owner_id) {
    const owner = db.users.find((u) => u.id === Number(r.owner_id));
    if (!owner || owner.role !== "merchant") bag.add("owner", "debe tener rol comercio");
  }
  return bag;
}

function validateMenuItem(db, m) {
  const bag = errorBag();
  if (!db.restaurants.some((r) => r.id === Number(m.restaurant_id))) bag.add("restaurant", "es obligatorio");
  if (blank(m.name)) bag.add("name", "no puede quedar en blanco");
  else if (db.menu_items.some((x) => x.id !== m.id && x.restaurant_id === Number(m.restaurant_id)
                                    && x.name.toLowerCase() === str(m.name).trim().toLowerCase())) bag.add("name", "ya está en la carta de este local");
  checkLength(bag, "name", m.name, 120);
  checkNumber(bag, "price", m.price, { integer: true, gt: 0, lte: 100000 });
  checkLength(bag, "category", m.category, 60);
  checkLength(bag, "description", m.description, 500);
  return bag;
}

function validateExpense(ctx, e) {
  const bag = errorBag();
  if (!blank(e.menu_item_id) && !ctx.db.menu_items.some((m) => m.id === Number(e.menu_item_id))) bag.add("menu_item", "no existe");
  if (blank(e.description)) bag.add("description", "no puede quedar en blanco");
  checkLength(bag, "description", e.description, 200);
  checkNumber(bag, "amount", e.amount, { integer: true, gt: 0, lte: 200000 });
  if (blank(e.spent_on) || !parseDate(e.spent_on)) bag.add("spent_on", "no puede quedar en blanco");
  else if (parseDate(e.spent_on) > ctx.today) bag.add("spent_on", "no puede ser una fecha futura");
  return bag;
}

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && Object.prototype.hasOwnProperty.call(obj, k)).map((k) => [k, obj[k]]));
const toNumberOrNull = (v) => (blank(v) ? null : Number(v));
const findById = (list, id) => list.find((x) => x.id === Number(id));

// ---------- Rutas (mismas que config/routes.rb, bajo /api/v1) ----------
function route(ctx, method, path, params, body) {
  const seg = path.replace(/^\/+|\/+$/g, "").split("/");
  const [resource, id, extra] = seg;
  const { db } = ctx;

  // --- Autenticación ---
  if (resource === "auth") {
    if (method === "POST" && id === "login") {
      const user = db.users.find((u) => u.email === str(body.email).trim().toLowerCase());
      if (!user || user.password !== str(body.password)) {
        return { status: 401, data: { error: "Correo o contraseña incorrectos", code: "invalid_credentials" } };
      }
      return ok(startSession(ctx, user));
    }
    if (method === "POST" && id === "signup") {
      if (!body.user) return badRequest("user");
      const attrs = pick(body.user, ["name", "email", "password", "monthly_allowance", "role"]);
      const user = { id: null, name: str(attrs.name).trim(), email: str(attrs.email).trim().toLowerCase(),
                     role: ["student", "merchant"].includes(attrs.role) ? attrs.role : "student",
                     monthly_allowance: blank(attrs.monthly_allowance) ? 0 : attrs.monthly_allowance };
      const bag = validateUser(db, user, { isNew: true, password: attrs.password });
      if (bag.any()) return invalid(bag.errors);
      Object.assign(user, { id: ctx.nextId("users"), password: str(attrs.password), monthly_allowance: Number(user.monthly_allowance),
                            created_at: ctx.now.toISOString() });
      db.users.push(user);
      ctx.touch();
      return ok(startSession(ctx, user), 201);
    }
    const auth = ctx.requireUser();
    if (auth) return auth;
    if (method === "DELETE" && id === "logout") {
      delete db.sessions[ctx.token];
      ctx.touch();
      return noContent();
    }
    if (method === "GET" && id === "me") return ok(userJson(ctx, ctx.user));
    return notFound();
  }

  // --- Perfil ---
  if (resource === "profile") {
    const auth = ctx.requireUser();
    if (auth) return auth;
    if (method === "GET") return ok(userJson(ctx, ctx.user));
    if (method === "PATCH" || method === "PUT") {
      if (!body.profile) return badRequest("profile");
      const attrs = pick(body.profile, ["name", "monthly_allowance", "password"]);
      const candidate = { ...ctx.user, ...attrs };
      const bag = validateUser(db, candidate, { isNew: false, password: attrs.password });
      if (bag.any()) return invalid(bag.errors);
      if (attrs.name !== undefined) ctx.user.name = str(attrs.name).trim();
      if (attrs.monthly_allowance !== undefined) ctx.user.monthly_allowance = Number(attrs.monthly_allowance);
      if (!blank(attrs.password)) ctx.user.password = str(attrs.password);
      ctx.touch();
      return ok(userJson(ctx, ctx.user));
    }
  }

  // --- Resumen y recomendador ---
  if (resource === "summary" && method === "GET") {
    return ctx.requireUser() || ok(summary(ctx));
  }
  if (resource === "recommendations" && method === "GET") {
    return ctx.requireUser() || recommendations(ctx, params);
  }

  // --- Campus: lectura pública, escritura solo admin ---
  if (resource === "campuses") {
    if (method === "GET" && !id) {
      const counts = {};
      db.restaurants.forEach((r) => { counts[r.campus_id] = (counts[r.campus_id] || 0) + 1; });
      return ok(db.campuses.slice().sort((a, b) => a.name.localeCompare(b.name, "es")).map((c) => campusJson(c, counts)));
    }
    if (method === "GET") {
      const campus = findById(db.campuses, id);
      return campus ? ok(campusJson(campus)) : notFound();
    }
    const auth = ctx.requireUser();
    if (auth) return auth;
    if (method === "POST" && !id) {
      if (!body.campus) return badRequest("campus");
      if (!isAdmin(ctx.user)) return forbidden();
      const attrs = pick(body.campus, ["name", "address", "latitude", "longitude"]);
      const campus = { id: null, name: str(attrs.name).trim(), address: str(attrs.address).trim() || null,
                       latitude: toNumberOrNull(attrs.latitude), longitude: toNumberOrNull(attrs.longitude) };
      const bag = validateCampus(db, { ...campus, latitude: attrs.latitude, longitude: attrs.longitude });
      if (bag.any()) return invalid(bag.errors);
      campus.id = ctx.nextId("campuses");
      db.campuses.push(campus);
      ctx.touch();
      return ok(campusJson(campus), 201);
    }
    const campus = findById(db.campuses, id);
    if (!campus) return notFound();
    if (!isAdmin(ctx.user)) return forbidden();
    if (method === "PATCH" || method === "PUT") {
      if (!body.campus) return badRequest("campus");
      const attrs = pick(body.campus, ["name", "address", "latitude", "longitude"]);
      const candidate = { ...campus, ...attrs };
      const bag = validateCampus(db, candidate);
      if (bag.any()) return invalid(bag.errors);
      if (attrs.name !== undefined) campus.name = str(attrs.name).trim();
      if (attrs.address !== undefined) campus.address = str(attrs.address).trim() || null;
      if (attrs.latitude !== undefined) campus.latitude = toNumberOrNull(attrs.latitude);
      if (attrs.longitude !== undefined) campus.longitude = toNumberOrNull(attrs.longitude);
      ctx.touch();
      return ok(campusJson(campus));
    }
    if (method === "DELETE") {
      if (db.restaurants.some((r) => r.campus_id === campus.id)) {
        return invalid({ base: ["No se puede eliminar porque tiene locales asociados"] });
      }
      db.campuses = db.campuses.filter((c) => c.id !== campus.id);
      ctx.touch();
      return noContent();
    }
  }

  // --- Locales ---
  if (resource === "restaurants") {
    if (method === "GET" && id === "mine") {
      const auth = ctx.requireUser();
      if (auth) return auth;
      if (!isAdmin(ctx.user) && !isMerchant(ctx.user)) return forbidden();
      const list = isAdmin(ctx.user) ? db.restaurants : db.restaurants.filter((r) => r.owner_id === ctx.user.id);
      return ok(list.slice().sort((a, b) => a.name.localeCompare(b.name, "es")).map((r) => restaurantJson(ctx, r)));
    }
    if (method === "GET" && !id) {
      let list = db.restaurants.slice();
      if (!blank(params.campus_id)) list = list.filter((r) => r.campus_id === Number(params.campus_id));
      if (!blank(params.category)) list = list.filter((r) => r.category === params.category);
      if (!blank(params.q)) list = list.filter((r) => r.name.toLowerCase().includes(String(params.q).toLowerCase()));
      const lat = Number(params.lat);
      const lng = Number(params.lng);
      if (!blank(params.lat) && !blank(params.lng) && Number.isFinite(lat) && Number.isFinite(lng)) {
        const withDistance = list.map((r) => ({ r, d: r.latitude == null ? null : haversineKm(lat, lng, r.latitude, r.longitude) }));
        withDistance.sort((a, b) => (a.d === null) - (b.d === null) || (a.d ?? 0) - (b.d ?? 0));
        return ok(withDistance.map(({ r, d }) => restaurantJson(ctx, r, { distance: d })));
      }
      return ok(list.sort((a, b) => a.name.localeCompare(b.name, "es")).map((r) => restaurantJson(ctx, r)));
    }
    if (method === "GET") {
      const restaurant = findById(db.restaurants, id);
      return restaurant ? ok(restaurantJson(ctx, restaurant, { withMenu: true })) : notFound();
    }
    const auth = ctx.requireUser();
    if (auth) return auth;
    const allowed = ["name", "category", "address", "description", "campus_id", "latitude", "longitude"];
    if (isAdmin(ctx.user)) allowed.push("owner_id");
    if (method === "POST" && !id) {
      if (!body.restaurant) return badRequest("restaurant");
      if (!isAdmin(ctx.user) && !isMerchant(ctx.user)) return forbidden();
      const attrs = pick(body.restaurant, allowed);
      const restaurant = { id: null, ...attrs, name: str(attrs.name).trim(), campus_id: Number(attrs.campus_id) || null,
                           owner_id: isMerchant(ctx.user) ? ctx.user.id : toNumberOrNull(attrs.owner_id) };
      const bag = validateRestaurant(db, restaurant);
      if (bag.any()) return invalid(bag.errors);
      Object.assign(restaurant, { id: ctx.nextId("restaurants"), latitude: toNumberOrNull(attrs.latitude),
                                  longitude: toNumberOrNull(attrs.longitude), created_at: ctx.now.toISOString() });
      db.restaurants.push(restaurant);
      ctx.touch();
      return ok(restaurantJson(ctx, restaurant), 201);
    }
    const restaurant = findById(db.restaurants, id);
    if (!restaurant) return notFound();
    if (!canManageRestaurant(ctx.user, restaurant)) return forbidden();
    if (method === "PATCH" || method === "PUT") {
      if (!body.restaurant) return badRequest("restaurant");
      const attrs = pick(body.restaurant, allowed);
      const candidate = { ...restaurant, ...attrs };
      const bag = validateRestaurant(db, candidate);
      if (bag.any()) return invalid(bag.errors);
      Object.entries(attrs).forEach(([k, v]) => {
        restaurant[k] = ["latitude", "longitude", "owner_id", "campus_id"].includes(k) ? toNumberOrNull(v) : str(v).trim();
      });
      ctx.touch();
      return ok(restaurantJson(ctx, restaurant));
    }
    if (method === "DELETE") {
      const itemIds = db.menu_items.filter((m) => m.restaurant_id === restaurant.id).map((m) => m.id);
      db.menu_items = db.menu_items.filter((m) => m.restaurant_id !== restaurant.id);
      db.expenses.forEach((e) => { if (itemIds.includes(e.menu_item_id)) e.menu_item_id = null; });
      db.restaurants = db.restaurants.filter((r) => r.id !== restaurant.id);
      ctx.touch();
      return noContent();
    }
  }

  // --- Platos ---
  if (resource === "menu_items") {
    if (method === "GET" && !id) {
      let list = db.menu_items.slice();
      if (!blank(params.restaurant_id)) list = list.filter((m) => m.restaurant_id === Number(params.restaurant_id));
      if (!blank(params.campus_id)) list = list.filter((m) => findById(db.restaurants, m.restaurant_id)?.campus_id === Number(params.campus_id));
      if (!blank(params.category)) list = list.filter((m) => m.category === params.category);
      if (!blank(params.min_price)) list = list.filter((m) => m.price >= parseInt(params.min_price, 10));
      if (!blank(params.max_price)) list = list.filter((m) => m.price <= parseInt(params.max_price, 10));
      if (!blank(params.q)) list = list.filter((m) => m.name.toLowerCase().includes(String(params.q).toLowerCase()));
      if (params.available === "true") list = list.filter((m) => m.available);
      list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, "es"));
      return ok(list.map((m) => menuItemJson(ctx, m)));
    }
    if (method === "GET") {
      const item = findById(db.menu_items, id);
      return item ? ok(menuItemJson(ctx, item)) : notFound();
    }
    const auth = ctx.requireUser();
    if (auth) return auth;
    const fields = ["restaurant_id", "name", "description", "price", "category", "available"];
    if (method === "POST" && !id) {
      if (!body.menu_item) return badRequest("menu_item");
      const attrs = pick(body.menu_item, fields);
      const item = { id: null, restaurant_id: Number(attrs.restaurant_id) || null, name: str(attrs.name).trim(),
                     description: blank(attrs.description) ? null : str(attrs.description), price: attrs.price, category: str(attrs.category).trim(),
                     available: attrs.available === undefined ? true : Boolean(attrs.available) };
      const restaurant = findById(db.restaurants, item.restaurant_id);
      if (restaurant && !canManageRestaurant(ctx.user, restaurant)) return forbidden();
      const bag = validateMenuItem(db, item);
      if (bag.any()) return invalid(bag.errors);
      Object.assign(item, { id: ctx.nextId("menu_items"), price: Number(item.price), created_at: ctx.now.toISOString() });
      db.menu_items.push(item);
      ctx.touch();
      return ok(menuItemJson(ctx, item), 201);
    }
    const item = findById(db.menu_items, id);
    if (!item) return notFound();
    const restaurant = findById(db.restaurants, item.restaurant_id);
    if (!canManageRestaurant(ctx.user, restaurant)) return forbidden();
    if (method === "PATCH" || method === "PUT") {
      if (!body.menu_item) return badRequest("menu_item");
      const attrs = pick(body.menu_item, fields.filter((f) => f !== "restaurant_id"));
      const candidate = { ...item, ...attrs };
      const bag = validateMenuItem(db, candidate);
      if (bag.any()) return invalid(bag.errors);
      if (attrs.name !== undefined) item.name = str(attrs.name).trim();
      if (attrs.description !== undefined) item.description = str(attrs.description);
      if (attrs.price !== undefined) item.price = Number(attrs.price);
      if (attrs.category !== undefined) item.category = str(attrs.category).trim();
      if (attrs.available !== undefined) item.available = Boolean(attrs.available);
      ctx.touch();
      return ok(menuItemJson(ctx, item));
    }
    if (method === "DELETE") {
      db.menu_items = db.menu_items.filter((m) => m.id !== item.id);
      db.expenses.forEach((e) => { if (e.menu_item_id === item.id) e.menu_item_id = null; });
      ctx.touch();
      return noContent();
    }
  }

  // --- Gastos: cada usuario los suyos; el admin puede verlos ---
  if (resource === "expenses") {
    const auth = ctx.requireUser();
    if (auth) return auth;
    const fields = ["description", "amount", "spent_on", "menu_item_id"];
    if (method === "GET" && !id) {
      let list = db.expenses.filter((e) => e.user_id === ctx.user.id);
      const m = /^(\d{4})-(\d{2})$/.exec(str(params.month));
      if (m) list = list.filter((e) => e.spent_on.startsWith(`${m[1]}-${m[2]}`));
      list.sort((a, b) => (a.spent_on < b.spent_on ? 1 : a.spent_on > b.spent_on ? -1 : b.id - a.id));
      return ok(list.map((e) => expenseJson(ctx, e)));
    }
    if (method === "POST" && !id) {
      if (!body.expense) return badRequest("expense");
      const attrs = pick(body.expense, fields);
      const expense = { id: null, user_id: ctx.user.id, menu_item_id: blank(attrs.menu_item_id) ? null : Number(attrs.menu_item_id),
                        description: str(attrs.description).trim(), amount: attrs.amount, spent_on: str(attrs.spent_on) };
      fillFromMenuItem(ctx, expense);
      const bag = validateExpense(ctx, expense);
      if (bag.any()) return invalid(bag.errors);
      Object.assign(expense, { id: ctx.nextId("expenses"), amount: Number(expense.amount), created_at: ctx.now.toISOString() });
      db.expenses.push(expense);
      ctx.touch();
      return ok(expenseJson(ctx, expense), 201);
    }
    const expense = findById(db.expenses, id);
    if (!expense) return notFound();
    const owner = expense.user_id === ctx.user.id;
    if (method === "GET") return owner || isAdmin(ctx.user) ? ok(expenseJson(ctx, expense)) : forbidden();
    if (!owner) return forbidden();
    if (method === "PATCH" || method === "PUT") {
      if (!body.expense) return badRequest("expense");
      const attrs = pick(body.expense, fields);
      const candidate = { ...expense, ...attrs };
      if (attrs.menu_item_id !== undefined) candidate.menu_item_id = blank(attrs.menu_item_id) ? null : Number(attrs.menu_item_id);
      fillFromMenuItem(ctx, candidate);
      const bag = validateExpense(ctx, candidate);
      if (bag.any()) return invalid(bag.errors);
      Object.assign(expense, { description: str(candidate.description).trim(), amount: Number(candidate.amount),
                               spent_on: str(candidate.spent_on), menu_item_id: candidate.menu_item_id ?? null });
      ctx.touch();
      return ok(expenseJson(ctx, expense));
    }
    if (method === "DELETE") {
      db.expenses = db.expenses.filter((e) => e.id !== expense.id);
      ctx.touch();
      return noContent();
    }
  }

  // --- Administración de usuarios ---
  if (resource === "admin" && id === "users") {
    const auth = ctx.requireUser();
    if (auth) return auth;
    const userId = extra;
    if (method === "GET" && !userId) {
      if (!isAdmin(ctx.user)) return forbidden();
      let list = db.users.slice();
      if (["student", "merchant", "admin"].includes(params.role)) list = list.filter((u) => u.role === params.role);
      return ok(list.sort((a, b) => a.name.localeCompare(b.name, "es")).map((u) => userJson(ctx, u)));
    }
    if ((method === "PATCH" || method === "PUT") && userId) {
      const target = findById(db.users, userId);
      if (!target) return notFound();
      if (!isAdmin(ctx.user) || target.id === ctx.user.id) return forbidden();
      if (!body.user) return badRequest("user");
      if (body.user.role !== undefined) {
        if (!["student", "merchant", "admin"].includes(body.user.role)) return invalid({ role: ["no está incluido en la lista"] });
        target.role = body.user.role;
        if (target.role !== "merchant") db.restaurants.forEach((r) => { if (r.owner_id === target.id) r.owner_id = null; });
      }
      ctx.touch();
      return ok(userJson(ctx, target));
    }
  }

  return notFound();
}

function fillFromMenuItem(ctx, expense) {
  if (!expense.menu_item_id) return;
  const item = findById(ctx.db.menu_items, expense.menu_item_id);
  if (!item) return;
  const restaurant = findById(ctx.db.restaurants, item.restaurant_id);
  if (blank(expense.amount)) expense.amount = item.price;
  if (blank(expense.description)) expense.description = `${item.name} — ${restaurant?.name ?? ""}`;
}

function startSession(ctx, user) {
  const token = `demo.${user.id}.${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  const exp = new Date(ctx.now.getTime() + SESSION_HOURS * 3600 * 1000);
  ctx.db.sessions[token] = { user_id: user.id, exp: exp.toISOString() };
  ctx.touch();
  return { token, expires_at: exp.toISOString(), user: userJson(ctx, user) };
}
