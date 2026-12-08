import { ApiError } from "../api/client.js";
import { fieldErrorsFrom, messageFor } from "../lib/errors.js";

describe("messageFor", () => {
  it("explica la falta de conexión sin detalles técnicos", () => {
    expect(messageFor(new ApiError("x", 0))).toMatch(/conectar con el servidor/);
  });

  it("muestra un mensaje claro ante un 403", () => {
    expect(messageFor(new ApiError("forbidden", 403))).toBe("No tienes permisos para realizar esta acción.");
  });

  it("avisa cuando el servidor está caído o reiniciándose (502/503/504)", () => {
    [502, 503, 504].forEach((s) => expect(messageFor(new ApiError("Bad Gateway", s))).toMatch(/no está disponible/));
  });

  it("no expone errores 500", () => {
    expect(messageFor(new ApiError("PG::Error stack trace", 500))).toBe("El servidor tuvo un problema. Inténtalo más tarde.");
  });
});

describe("fieldErrorsFrom", () => {
  it("convierte el detalle de un 422 en un mensaje por campo", () => {
    const error = new ApiError("Revisa los datos", 422, { details: { price: ["debe ser mayor que 0"], name: ["no puede quedar en blanco"] } });
    expect(fieldErrorsFrom(error)).toEqual({ price: "debe ser mayor que 0", name: "no puede quedar en blanco" });
  });

  it("ignora errores que no son de validación", () => {
    expect(fieldErrorsFrom(new ApiError("x", 403))).toEqual({});
  });
});
