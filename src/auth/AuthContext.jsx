import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { setUnauthorizedHandler, tokenStore } from "../api/client.js";
import { authApi } from "../api/endpoints.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()));
  const [sessionExpired, setSessionExpired] = useState(false);

  // Si la API responde 401 en cualquier pantalla, se cierra la sesión y se vuelve al login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSessionExpired(true);
    });
  }, []);

  // Al recargar la página se recupera el usuario a partir del token guardado.
  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  const startSession = useCallback(({ token, user: sessionUser }) => {
    tokenStore.set(token);
    setUser(sessionUser);
    setSessionExpired(false);
  }, []);

  const login = useCallback(async (email, password) => {
    startSession(await authApi.login(email, password));
  }, [startSession]);

  const signup = useCallback(async (fields) => {
    startSession(await authApi.signup(fields));
  }, [startSession]);

  // El logout revoca el token en el servidor; aunque falle la red, la sesión local se cierra igual.
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* sin conexión: igual se limpia la sesión local */
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    setUser(await authApi.me());
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking,
      sessionExpired,
      login,
      signup,
      logout,
      refreshUser,
      setUser,
      hasRole: (...roles) => Boolean(user && roles.includes(user.role)),
    }),
    [user, checking, sessionExpired, login, signup, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
