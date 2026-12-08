# BalanceFood — Aplicación web (frontend)

Interfaz web de **BalanceFood**: estudiantes con la Beca JUNAEB comparan precios reales de los locales de su campus,
registran lo que comen y saben cuánto pueden gastar cada día; los comercios publican su carta y el administrador
gestiona campus y roles. Consume la [API Rails](https://github.com/tsengian36-rgb/BalanceFood-Backend);
la app móvil vive en [BalanceFood/mobile](https://github.com/tsengian36-rgb/BalanceFood/tree/main/mobile).

Proyecto de **Computación Web y Móvil (INFO8)** — UTEM.

## Stack

React 18 · Vite 5 · React Router 6 · JavaScript · CSS propio (responsive, sin framework) · Vitest + Testing Library.

## Puesta en marcha

Requisitos: Node 20 o superior y la API corriendo (ver el README del backend).

```bash
npm install
cp .env.example .env     # ajusta VITE_API_URL si la API no está en localhost:3000
npm run dev              # http://localhost:5173
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Tests (Vitest) |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build localmente |

### Variables de entorno

| Variable | Uso |
|---|---|
| `VITE_API_URL` | URL base de la API, por ejemplo `http://localhost:3000/api/v1`. Se fija al hacer el build. |

## Usuarios de prueba

Contraseña **`Password123`**: `estudiante@balancefood.cl` · `comercio@balancefood.cl` · `comercio2@balancefood.cl` · `admin@balancefood.cl`.

## Pantallas por rol

| Ruta | Pantalla | Quién la ve | Endpoints |
|---|---|---|---|
| `/explorar` | Catálogo por campus y búsqueda | Todos (sin sesión también) | `GET /campuses`, `GET /restaurants` |
| `/locales/:id` | Carta del local; "Lo comí hoy" (estudiante); "Administrar carta" si `permissions.manage_menu` | Todos | `GET /restaurants/:id`, `POST /expenses` |
| `/login`, `/registro` | Ingreso y registro (estudiante o comercio) | Visitantes | `POST /auth/login`, `POST /auth/signup` |
| `/panel` | Saldo, presupuesto diario, proyección, alerta, últimos 7 días, gasto por categoría | Estudiante | `GET /summary`, `PATCH /profile` |
| `/recomendador` | Simulador de saldo + campus → platos que alcanzan | Estudiante | `GET /recommendations` |
| `/gastos` | CRUD de gastos con filtro por mes | Usuarios con sesión | `GET/POST/PATCH/DELETE /expenses` |
| `/mis-locales` | CRUD de locales (con "Usar mi ubicación") | Comercio (propios), admin (todos) | `GET /restaurants/mine`, `POST/PATCH/DELETE /restaurants` |
| `/mis-locales/:id/carta` | CRUD de platos y disponibilidad | Dueño o admin | `GET /restaurants/:id`, `POST/PATCH/DELETE /menu_items` |
| `/admin/campus` | CRUD de campus | Admin | `GET/POST/PATCH/DELETE /campuses` |
| `/admin/usuarios` | Cambio de rol | Admin | `GET /admin/users`, `PATCH /admin/users/:id` |

## Roles en la interfaz

- `RequireAuth roles={[...]}` protege rutas: sin sesión redirige al login; con un rol no permitido muestra **Acceso denegado**.
- El menú lateral muestra solo las secciones del rol.
- Los botones Editar/Eliminar de locales y platos dependen de `permissions` que entrega la API.
- Ocultar es solo UX: si igual se intenta, la API responde **403** y se muestra "No tienes permisos para realizar esta acción".

## Arquitectura

```
src/
  api/client.js         fetch: base URL por variable de entorno, JWT, errores normalizados, 401 → cierra sesión
  api/endpoints.js      todas las rutas de la API en un solo lugar
  auth/AuthContext.jsx  sesión (login, registro, logout con revocación, usuario actual)
  auth/guards.jsx       RequireAuth, RoleGate, inicio según rol
  hooks/useAsync.js     carga asíncrona con loading/error/reload (descarta respuestas obsoletas)
  lib/errors.js         mensaje por código HTTP y errores 422 por campo
  lib/format.js         pesos chilenos, fechas
  components/           Layout (menú por rol) y componentes de UI (Field, Notice, ErrorState…)
  pages/                una página por pantalla
  test/                 tests de Vitest
```

## Manejo de errores y estados

| Situación | Comportamiento |
|---|---|
| Carga | Spinner con texto en cada pantalla |
| Éxito | Aviso verde que se cierra solo |
| 422 | Mensaje bajo cada campo (`fieldErrorsFrom`) + resumen |
| 401 | Se borra el token y se vuelve al login con "Tu sesión expiró" |
| 403 | Página o aviso "Acceso denegado" |
| 404 | Mensaje claro y enlace para volver |
| Sin conexión / 5xx | Mensaje entendible y botón **Reintentar** |

## Tests

```bash
npm test
```

22 tests: cliente API (token, 401, 422, sin red), mensajes de error (incluido servidor no disponible), formatos, formulario de login,
`RoleGate`/inicio por rol y `RequireAuth` (si el servidor no responde al recargar, ofrece *Reintentar* sin cerrar la sesión).

## Despliegue

Producción en el servidor del curso con **Jenkins + Docker** (`Jenkinsfile`, `Dockerfile`, `nginx.conf`):

- `docker build` compila la SPA con Vite (Node 22) y la sirve con Nginx. `VITE_API_URL` se incrusta al compilar (`https://apisecondfood.frubilarz.cl/api/v1`).
- En `main`, Jenkins despliega el contenedor `secondfood-frontend` en `127.0.0.1:4107` y verifica `/health` y que `/` devuelva la SPA.
- `nginx.conf` responde `index.html` en cualquier ruta (React Router) y cachea `/assets/`, cuyos nombres llevan hash.
- **Web:** https://websecondfood.frubilarz.cl

Alternativa: sitio estático en Vercel, Netlify o Render. `vercel.json` y `public/_redirects` ya traen la regla `/* → /index.html`.

## Flujo de trabajo

Ramas por funcionalidad → Pull Request con code review de otro integrante → merge a `main`. CI (GitHub Actions) corre tests y build en cada PR.
