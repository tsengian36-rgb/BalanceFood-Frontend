import { clp, shortDate } from "../lib/format.js";

describe("clp", () => {
  it("formatea pesos chilenos con separador de miles", () => {
    expect(clp(3500)).toBe("$3.500");
    expect(clp(47000)).toBe("$47.000");
  });

  it("muestra montos negativos con signo", () => {
    expect(clp(-1200)).toBe("-$1.200");
  });

  it("trata valores vacíos como cero", () => {
    expect(clp(null)).toBe("$0");
  });
});

describe("shortDate", () => {
  it("no desplaza la fecha por zona horaria", () => {
    expect(shortDate("2026-11-01")).toMatch(/^1 /);
  });
});
