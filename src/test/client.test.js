import { ApiError, request, setUnauthorizedHandler, tokenStore } from "../api/client.js";

function mockFetch(status, body) {
  global.fetch = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe("cliente de la API", () => {
  it("envía el token en el encabezado Authorization", async () => {
    tokenStore.set("abc.def.ghi");
    mockFetch(200, []);
    await request("/expenses");
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer abc.def.ghi");
  });

  it("ante un 401 borra el token y avisa a la sesión", async () => {
    tokenStore.set("vencido");
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    mockFetch(401, { error: "Sesión inválida o expirada", code: "unauthorized" });

    await expect(request("/summary")).rejects.toBeInstanceOf(ApiError);
    expect(tokenStore.get()).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("entrega los errores por campo de un 422", async () => {
    mockFetch(422, { error: "Revisa los datos ingresados", details: { amount: ["debe ser mayor que 0"] } });
    await expect(request("/expenses", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 422,
      details: { amount: ["debe ser mayor que 0"] },
    });
  });

  it("convierte un fallo de red en un error con status 0", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(request("/restaurants")).rejects.toMatchObject({ status: 0 });
  });
});
