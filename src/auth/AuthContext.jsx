import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { setUnauthorizedHandler, tokenStore } from "../api/client.js";
import { authApi } from "../api/endpoints.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()));
  const [sessionExpired, setSessionExpired] = useState(false);
  // Error al recuperar la sesión que NO es un 401 (sin internet, servidor reiniciándose):
  // se conserva el token y se ofrece reintentar en vez de mandar a la persona al login.
  const [restoreError, setRestoreError] = useState(null);

  // Si la API responde 401 en cualquier pantalla, se cierra la sesión y se vuelve al login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSessionExpired(true);
    });
  }, []);

  // Al recargar la página se recupera el usuario a partir del token guardado.
  // Un 401 ya borra el token en el cliente HTTP; cualquier otro error permite reintentar.
  const fetchSession = useCallback(() => {
    authApi
      .me()
      .then(setUser)
      .catch((err) => {
        if (err?.status !== 401) setRestoreError(err);
      })
      .finally(() => setChecking(false));
  }, []);

  // "Reintentar" tras un error de red: vuelve a mostrar la carga y consulta de nuevo.
  const restoreSession = useCallback(() => {
    if (!tokenStore.get()) {
      setChecking(false);
      return;
    }
    setChecking(true);
    setRestoreError(null);
    fetchSession();
  }, [fetchSession]);

  // Al montar, `checking` ya parte en true si hay token: solo falta consultar la API.
  useEffect(() => {
    if (tokenStore.get()) fetchSession();
  }, [fetchSession]);

  const startSession = useCallback(({ token, user: sessionUser }) => {
    tokenStore.set(token);
    setUser(sessionUser);
    setSessionExpired(false);
    setRestoreError(null);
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
    setRestoreError(null);
  }, []);

  const refreshUser = useCallback(async () => {
    setUser(await authApi.me());
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking,
      sessionExpired,
      restoreError,
      restoreSession,
      login,
      signup,
      logout,
      refreshUser,
      setUser,
      hasRole: (...roles) => Boolean(user && roles.includes(user.role)),
    }),
    [user, checking, sessionExpired, restoreError, restoreSession, login, signup, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
