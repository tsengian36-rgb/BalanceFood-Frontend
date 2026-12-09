import { useCallback, useEffect, useRef, useState } from "react";

// Ejecuta una carga asíncrona y expone { data, loading, error, reload, setData }.
// Ignora respuestas que llegan después de que el componente se desmontó o cambió la dependencia.
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const requestId = useRef(0);

  const run = useCallback(async () => {
    const id = ++requestId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await loader();
      if (id === requestId.current) setState({ data, loading: false, error: null });
    } catch (error) {
      if (id === requestId.current) setState((s) => ({ ...s, loading: false, error }));
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    run();
    // Al desmontar o cambiar la dependencia, invalida la petición en curso.
    const counter = requestId;
    return () => {
      counter.current++;
    };
  }, [run]);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload: run, setData };
}
