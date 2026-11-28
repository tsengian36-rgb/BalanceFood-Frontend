import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";
import { RequireAuth, homePathFor } from "./auth/guards.jsx";
import Layout from "./components/Layout.jsx";
import { Loading } from "./components/ui.jsx";
import AdminCampuses from "./pages/AdminCampuses.jsx";
import AdminUsers from "./pages/AdminUsers.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Expenses from "./pages/Expenses.jsx";
import Explore from "./pages/Explore.jsx";
import Login from "./pages/Login.jsx";
import MenuManager from "./pages/MenuManager.jsx";
import MyRestaurants from "./pages/MyRestaurants.jsx";
import NotFound from "./pages/NotFound.jsx";
import Recommender from "./pages/Recommender.jsx";
import Register from "./pages/Register.jsx";
import RestaurantDetail from "./pages/RestaurantDetail.jsx";

function Home() {
  const { user, checking } = useAuth();
  if (checking) return <Loading label="Verificando tu sesión…" />;
  return <Navigate to={homePathFor(user)} replace />;
}

function GuestOnly({ children }) {
  const { user, checking } = useAuth();
  if (checking) return <Loading />;
  return user ? <Navigate to={homePathFor(user)} replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />

        {/* Públicas */}
        <Route path="explorar" element={<Explore />} />
        <Route path="locales/:id" element={<RestaurantDetail />} />
        <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="registro" element={<GuestOnly><Register /></GuestOnly>} />

        {/* Estudiante */}
        <Route path="panel" element={<RequireAuth roles={["student"]}><Dashboard /></RequireAuth>} />
        <Route path="recomendador" element={<RequireAuth roles={["student"]}><Recommender /></RequireAuth>} />
        <Route path="gastos" element={<RequireAuth><Expenses /></RequireAuth>} />

        {/* Comercio y administrador */}
        <Route path="mis-locales" element={<RequireAuth roles={["merchant", "admin"]}><MyRestaurants /></RequireAuth>} />
        <Route path="mis-locales/:id/carta" element={<RequireAuth roles={["merchant", "admin"]}><MenuManager /></RequireAuth>} />

        {/* Administrador */}
        <Route path="admin/campus" element={<RequireAuth roles={["admin"]}><AdminCampuses /></RequireAuth>} />
        <Route path="admin/usuarios" element={<RequireAuth roles={["admin"]}><AdminUsers /></RequireAuth>} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
