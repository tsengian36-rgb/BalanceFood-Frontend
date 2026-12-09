// Traduce un ApiError a un mensaje entendible para la persona usuaria.
// Nunca se muestra JSON crudo ni trazas técnicas.
export function messageFor(error) {
  if (!error) return "";
  switch (error.status) {
    case 0:
      return "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
    case 401:
      return error.message || "Tu sesión expiró. Vuelve a iniciar sesión.";
    case 403:
      return "No tienes permisos para realizar esta acción.";
    case 404:
      return "No encontramos lo que buscabas. Puede que haya sido eliminado.";
    case 422:
      return error.message || "Revisa los datos ingresados.";
    case 429:
      return "Demasiados intentos. Espera un minuto e inténtalo de nuevo.";
    case 502:
    case 503:
    case 504:
      return "El servidor no está disponible en este momento. Inténtalo en unos minutos.";
    default:
      if (error.status >= 500) return "El servidor tuvo un problema. Inténtalo más tarde.";
      return error.message || "Ocurrió un error inesperado.";
  }
}

// Errores por campo de una respuesta 422:
// { name: ["no puede quedar en blanco"] } -> { name: "no puede quedar en blanco" }
export function fieldErrorsFrom(error) {
  if (error?.status !== 422 || !error.details) return {};
  return Object.fromEntries(Object.entries(error.details).map(([field, msgs]) => [field, [].concat(msgs).join(", ")]));
}
