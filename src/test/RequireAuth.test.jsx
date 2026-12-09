import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ApiError } from "../api/client.js";
import { RequireAuth } from "../auth/guards.jsx";
import * as AuthModule from "../auth/AuthContext.jsx";

function renderWith(auth) {
  vi.spyOn(AuthModule, "useAuth").mockReturnValue({ user: null, checking: false, ...auth });
  return render(
    <MemoryRouter initialEntries={["/gastos"]}>
      <Routes>
        <Route path="/gastos" element={<RequireAuth><p>Mis gastos</p></RequireAuth>} />
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("RequireAuth", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sin sesión manda al login", () => {
    renderWith({});
    expect(screen.getByText("Pantalla de login")).toBeInTheDocument();
  });

  it("si el servidor no responde al recargar, no cierra la sesión: ofrece reintentar", async () => {
    const restoreSession = vi.fn();
    renderWith({ restoreError: new ApiError("Bad Gateway", 502), restoreSession });

    expect(screen.queryByText("Pantalla de login")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/no está disponible/);
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(restoreSession).toHaveBeenCalled();
  });

  it("con sesión muestra la página", () => {
    renderWith({ user: { id: 1, role: "student" } });
    expect(screen.getByText("Mis gastos")).toBeInTheDocument();
  });
});
