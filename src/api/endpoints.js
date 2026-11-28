import { api } from "./client.js";

// Un único lugar con todas las rutas de la API: las páginas no arman URLs a mano.
export const authApi = {
  login: (email, password) => api.post("/auth/login", { email, password }),
  signup: (user) => api.post("/auth/signup", { user }),
  logout: () => api.delete("/auth/logout"),
  me: () => api.get("/auth/me"),
  updateProfile: (profile) => api.patch("/profile", { profile }),
};

export const campusesApi = {
  list: () => api.get("/campuses"),
  create: (campus) => api.post("/campuses", { campus }),
  update: (id, campus) => api.patch(`/campuses/${id}`, { campus }),
  remove: (id) => api.delete(`/campuses/${id}`),
};

export const restaurantsApi = {
  list: (params) => api.get("/restaurants", params),
  mine: () => api.get("/restaurants/mine"),
  get: (id) => api.get(`/restaurants/${id}`),
  create: (restaurant) => api.post("/restaurants", { restaurant }),
  update: (id, restaurant) => api.patch(`/restaurants/${id}`, { restaurant }),
  remove: (id) => api.delete(`/restaurants/${id}`),
};

export const menuItemsApi = {
  list: (params) => api.get("/menu_items", params),
  create: (menuItem) => api.post("/menu_items", { menu_item: menuItem }),
  update: (id, menuItem) => api.patch(`/menu_items/${id}`, { menu_item: menuItem }),
  remove: (id) => api.delete(`/menu_items/${id}`),
};

export const expensesApi = {
  list: (params) => api.get("/expenses", params),
  create: (expense) => api.post("/expenses", { expense }),
  update: (id, expense) => api.patch(`/expenses/${id}`, { expense }),
  remove: (id) => api.delete(`/expenses/${id}`),
};

export const budgetApi = {
  summary: () => api.get("/summary"),
  recommendations: (params) => api.get("/recommendations", params),
};

export const adminApi = {
  users: (params) => api.get("/admin/users", params),
  updateRole: (id, role) => api.patch(`/admin/users/${id}`, { user: { role } }),
};
